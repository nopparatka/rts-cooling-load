'use strict';

const SHGC_CURVE_COEFFS = {

  A: [0, 3.36, -3.85, 1.49, 0.01],
  B: [0, 2.83, -2.42, 0.04, 0.55],
  D: [0, 2.85, -2.58, 0.40, 0.35],
  E: [0, 1.51, 2.49, -5.87, 2.88],
  J: [0, 0.08, 6.02, -8.84, 3.74],
};

function shgcTau(curveCode, phiDeg) {
  const [a,b,c,d,e] = SHGC_CURVE_COEFFS[curveCode];
  const x = Math.cos(phiDeg * Math.PI / 180);
  return a + b*x + c*x*x + d*x*x*x + e*x*x*x*x;
}

function shgcNormTau(curveCode, phiDeg) {
  return shgcTau(curveCode, phiDeg) / shgcTau(curveCode, 0);
}

const _shgcShapeIntegralCache = {};
function shgcHemisphericalShapeIntegral(curveCode) {
  if (_shgcShapeIntegralCache[curveCode] !== undefined) return _shgcShapeIntegralCache[curveCode];
  const hRad = 5 * Math.PI / 180;
  let sum = 0;
  for (let i = 0; i <= 18; i++) {
    const phiDeg = i * 5;
    const phiRad = phiDeg * Math.PI / 180;
    const integrand = shgcNormTau(curveCode, phiDeg) * Math.cos(phiRad) * Math.sin(phiRad);
    const weight = (i === 0 || i === 18) ? 1 : (i % 2 === 1 ? 4 : 2);
    sum += weight * integrand;
  }
  const S = (hRad / 3) * sum;
  _shgcShapeIntegralCache[curveCode] = S;
  return S;
}

function shgcHemispherical(shgc0, curveCode) {
  return shgc0 * 2 * shgcHemisphericalShapeIntegral(curveCode);
}

const SHGC_CURVE_INFO = {
  A: { en: 'Single, clear, uncoated' },
  B: { en: 'Single, tinted/body-coloured, uncoated' },
  D: { en: 'Coated: low-e / reflective / solar control' },
  E: { en: 'Double, clear + clear, uncoated' },
  J: { en: 'Triple, genuine low-e' },
};

const SHGC_TABLE = [
  { name: "Sngl 6mm CLR",                   shgc0: 0.84, curve: "A" },
  { name: "Sngl 6mm GRN",                   shgc0: 0.62, curve: "B" },
  { name: "Dbl 4mm LE CLR",                 shgc0: 0.63, curve: "D" },
  { name: "Dbl 6mm GRN-LE CLR",             shgc0: 0.32, curve: "D" },
  { name: "Dbl 6mm LE CLR",                 shgc0: 0.35, curve: "D" },
  { name: "Dbl 6mm NEU-LE CLR",             shgc0: 0.43, curve: "D" },
  { name: "Dbl 6mm REFL CLR",               shgc0: 0.28, curve: "D" },
  { name: "Trpl 5-12-4-12-4 mm GRN LE LE",  shgc0: 0.35, curve: "J" },
];

const MATERIALS = [{"name": "Air: In ceiling", "k": 5.3476, "isAir": true, "hSource": "rights-clean:SR05"}, {"name": "Air: In wall cavity", "k": 6.3694, "isAir": true, "hSource": "rights-clean:SR04"}, {"name": "Air: Indoor air - Horizontal surface", "k": 6.8493, "isAir": true, "hSource": "rights-clean:SR03"}, {"name": "Air: Indoor air - Vertical surface", "k": 7.7519, "isAir": true, "hSource": "rights-clean:SR02"}, {"name": "Air: Outdoor air", "k": 25.0, "isAir": true, "hSource": "rights-clean:SR01"}, {"name": "Aluminum", "k": 237.0, "isAir": false, "rho": 2800.0, "c": 897.0, "rhocSource": "rights-clean:MET01"}, {"name": "Basalt Fibre Insulation — 100 kg/m³", "k": 0.044, "isAir": false, "rho": 100.0, "c": 840.0, "rhocSource": "rights-clean:INS03"}, {"name": "Basalt Fibre Insulation — 45 kg/m³", "k": 0.049, "isAir": false, "rho": 45.0, "c": 840.0, "rhocSource": "rights-clean:INS05"}, {"name": "Basalt Fibre Insulation — 57.5 kg/m³", "k": 0.04, "isAir": false, "rho": 57.5, "c": 840.0, "rhocSource": "rights-clean:INS02"}, {"name": "Blast-Furnace Slag — 1000 kg/m³", "k": 0.302, "isAir": false, "rho": 1000.0, "c": 920.0, "rhocSource": "rights-clean:AGG05"}, {"name": "Blast-Furnace Slag — 1200 kg/m³", "k": 0.395, "isAir": false, "rho": 1200.0, "c": 920.0, "rhocSource": "rights-clean:AGG06"}, {"name": "Brick", "k": 0.9608, "isAir": false, "rho": 1952.2104, "c": 862.62, "rhocSource": "rights-clean:MAS01"}, {"name": "Calcium-Silicate Adhesive", "k": 0.9, "isAir": false, "rho": 1516.2, "c": 850.0, "rhocSource": "rights-clean:ADH01"}, {"name": "Calcium-Silicate Board — 222 kg/m³", "k": 0.0568, "isAir": false, "rho": 222.2537, "c": 1303.19, "rhocSource": "rights-clean:INS08"}, {"name": "Calcium-Silicate Board — 270 kg/m³", "k": 0.069, "isAir": false, "rho": 270.1367, "c": 1161.96, "rhocSource": "rights-clean:INS07"}, {"name": "Carpet", "k": 0.06, "isAir": false, "rho": 200, "c": 1300, "rhocSource": "estimated"}, {"name": "Cast iron", "k": 52, "isAir": false, "rho": 7200, "c": 460, "rhocSource": "estimated"}, {"name": "Cellulose Fibre — 70 kg/m³", "k": 0.04, "isAir": false, "rho": 70.0, "c": 1600.0, "rhocSource": "rights-clean:INS13"}, {"name": "Cellulose Insulation — 50 kg/m³", "k": 0.039, "isAir": false, "rho": 50.0, "c": 1600.0, "rhocSource": "rights-clean:INS14"}, {"name": "Cement Floating Screed — 1940 kg/m³", "k": 1.4, "isAir": false, "rho": 1940.0, "c": 1000.0, "rhocSource": "rights-clean:SCR02"}, {"name": "Ceramic tile", "k": 0.338, "isAir": false, "rho": 2300, "c": 800, "rhocSource": "estimated"}, {"name": "Clear glass", "k": 0.96, "isAir": false, "rho": 2528, "c": 880}, {"name": "Concrete", "k": 1.6, "isAir": false, "rho": 2300, "c": 850, "rhocSource": "rights-clean:CON02"}, {"name": "Concrete block", "k": 0.456, "isAir": false, "rho": 1900, "c": 850, "rhocSource": "th-dss:concrete-block-9cm"}, {"name": "Concrete roof tiles", "k": 0.993, "isAir": false, "rho": 2100, "c": 840, "rhocSource": "estimated"}, {"name": "Concrete — Medium Density", "k": 1.9375, "isAir": false, "rho": 2104.2, "c": 775.85, "rhocSource": "rights-clean:CON01"}, {"name": "Copper", "k": 388, "isAir": false, "rho": 8900, "c": 385, "rhocSource": "estimated"}, {"name": "Cotton-Fibre Insulation — 50 kg/m³", "k": 0.056, "isAir": false, "rho": 50.0, "c": 1273.0, "rhocSource": "rights-clean:INS06"}, {"name": "Dense Basalt Mineral-Fibre Board — 350 kg/m³", "k": 0.047, "isAir": false, "rho": 350.0, "c": 840.0, "rhocSource": "rights-clean:INS04"}, {"name": "Double corrugated fiber cement tiles", "k": 0.395, "isAir": false, "rho": 1700, "c": 900, "rhocSource": "estimated"}, {"name": "Expanded Clay — 719 kg/m³", "k": 0.13, "isAir": false, "rho": 719.0, "c": 850.0, "rhocSource": "rights-clean:AGG04"}, {"name": "Expanded Shale — 655 kg/m³", "k": 0.198, "isAir": false, "rho": 655.0, "c": 920.0, "rhocSource": "rights-clean:AGG03"}, {"name": "Fiber cement board", "k": 0.084, "isAir": false, "rho": 1200, "c": 900, "rhocSource": "estimated"}, {"name": "Flax Insulation Board", "k": 0.038, "isAir": false, "rho": 39.0, "c": 850.0, "rhocSource": "rights-clean:INS09"}, {"name": "Floating Screed — Medium Density", "k": 0.9662, "isAir": false, "rho": 2057.5, "c": 699.37, "rhocSource": "rights-clean:SCR01"}, {"name": "Granite", "k": 2.385, "isAir": false, "rho": 1974.0359, "c": 813.27, "rhocSource": "rights-clean:STN02"}, {"name": "Gypsum Fibreboard — High Density", "k": 0.3405, "isAir": false, "rho": 1133.3, "c": 1228.0, "rhocSource": "rights-clean:BRD01"}, {"name": "Gypsum Plaster", "k": 0.3, "isAir": false, "rho": 850.0, "c": 1000.0, "rhocSource": "rights-clean:FIN01"}, {"name": "Gypsum, Mineral and Fiber board", "k": 0.2113, "isAir": false, "rho": 732.0223, "c": 1383.88, "rhocSource": "rights-clean:BRD02"}, {"name": "Hardwood", "k": 0.13, "isAir": false, "rho": 650, "c": 1500, "rhocSource": "rights-clean:WOD04"}, {"name": "Hardwood Plywood — High Density", "k": 0.1, "isAir": false, "rho": 708.05, "c": 1600.0, "rhocSource": "rights-clean:WOD01"}, {"name": "Hollow Clay Brick — 600 kg/m³", "k": 0.12, "isAir": false, "rho": 600.0, "c": 850.0, "rhocSource": "rights-clean:MAS02"}, {"name": "Hollow Clay Brick — 695 kg/m³", "k": 0.13, "isAir": false, "rho": 695.0, "c": 850.0, "rhocSource": "rights-clean:MAS03"}, {"name": "ISO Wall", "k": 0.025, "isAir": false, "rho": 40, "c": 1400, "rhocSource": "estimated"}, {"name": "Insulation - Air Bubble, Bubble Foil", "k": 0.042, "isAir": false, "rho": 50, "c": 1500, "rhocSource": "estimated"}, {"name": "Insulation- Close cell polyolefins", "k": 0.032, "isAir": false, "rho": 30, "c": 1800, "rhocSource": "estimated"}, {"name": "Insulation- Close cell rubber", "k": 0.038, "isAir": false, "rho": 70, "c": 1500, "rhocSource": "estimated"}, {"name": "Insulation- Fiber Glass", "k": 0.043, "isAir": false, "rho": 53, "c": 840, "rhocSource": "rights-clean:INS01"}, {"name": "Insulation- Polyethylene foam, PE", "k": 0.024, "isAir": false, "rho": 30, "c": 2300, "rhocSource": "estimated"}, {"name": "Insulation- Polyurethane foam", "k": 0.025, "isAir": false, "rho": 32, "c": 1590, "rhocSource": "estimated"}, {"name": "Insulation- Rockwool", "k": 0.064, "isAir": false, "rho": 100, "c": 840, "rhocSource": "estimated"}, {"name": "Laminate flooring", "k": 0.115, "isAir": false, "rho": 800, "c": 1500, "rhocSource": "estimated"}, {"name": "Laminated Veneer Lumber", "k": 0.13, "isAir": false, "rho": 462.0, "c": 1600.0, "rhocSource": "rights-clean:WOD03"}, {"name": "Laminated glass", "k": 0.39, "isAir": false, "rho": 2528, "c": 880}, {"name": "Large corrugated translucent fiberglass tile", "k": 0.181, "isAir": false, "rho": 1500, "c": 1200, "rhocSource": "estimated"}, {"name": "Large, corrugated fiber cement tiles", "k": 0.441, "isAir": false, "rho": 1700, "c": 900, "rhocSource": "estimated"}, {"name": "Lightweight Calcium-Silicate Adhesive", "k": 0.216, "isAir": false, "rho": 820.0332, "c": 1306.6, "rhocSource": "rights-clean:ADH02"}, {"name": "Lightweight Mineral Plaster", "k": 0.1062, "isAir": false, "rho": 465.4663, "c": 1172.61, "rhocSource": "rights-clean:PLS01"}, {"name": "Lightweight roof tiles", "k": 0.341, "isAir": false, "rho": 1400, "c": 880, "rhocSource": "estimated"}, {"name": "Mirror", "k": 0.853, "isAir": false, "rho": 2528, "c": 880}, {"name": "Mortar", "k": 1.2, "isAir": false, "rho": 2000, "c": 850, "rhocSource": "rights-clean:PLS02"}, {"name": "Opaque white double corrugated fiberglass tile", "k": 0.208, "isAir": false, "rho": 1500, "c": 1200, "rhocSource": "estimated"}, {"name": "Parquet", "k": 0.167, "isAir": false, "rho": 700, "c": 1600, "rhocSource": "estimated"}, {"name": "Plaster board", "k": 0.8, "isAir": false, "rho": 1200, "c": 840, "rhocSource": "estimated"}, {"name": "Plaster for lightweight concrete", "k": 0.326, "isAir": false, "rho": 1000, "c": 840, "rhocSource": "estimated"}, {"name": "Plasterboard — Dense Grade", "k": 0.3, "isAir": false, "rho": 717.0, "c": 1000.0, "rhocSource": "rights-clean:BRD03"}, {"name": "Plywood", "k": 0.11, "isAir": false, "rho": 427, "c": 1600, "rhocSource": "rights-clean:WOD02"}, {"name": "Pumice Gravel — 750 kg/m³", "k": 0.186, "isAir": false, "rho": 750.0, "c": 920.0, "rhocSource": "rights-clean:AGG02"}, {"name": "Reflective glass", "k": 0.931, "isAir": false, "rho": 2528, "c": 880}, {"name": "Sintered Ash Material", "k": 0.14, "isAir": false, "rho": 720.0, "c": 920.0, "rhocSource": "rights-clean:AGG01"}, {"name": "Slate (for Roof)", "k": 1.7, "isAir": false, "rho": 1980, "c": 850, "rhocSource": "rights-clean:STN01"}, {"name": "Slate (for floor)", "k": 1.7, "isAir": false, "rho": 1980, "c": 850, "rhocSource": "rights-clean:STN01"}, {"name": "Small Corrugated Tiles", "k": 0.384, "isAir": false, "rho": 1700, "c": 900, "rhocSource": "estimated"}, {"name": "Smooth translucent fiberglass tile", "k": 0.213, "isAir": false, "rho": 1500, "c": 1200, "rhocSource": "estimated"}, {"name": "Softwood", "k": 0.13, "isAir": false, "rho": 650, "c": 1500, "rhocSource": "rights-clean:WOD04"}, {"name": "Steel", "k": 48, "isAir": false, "rho": 7800, "c": 477, "rhocSource": "rights-clean:MET02"}, {"name": "Tea glass", "k": 0.913, "isAir": false, "rho": 2528, "c": 880}, {"name": "Tempered glass", "k": 0.691, "isAir": false, "rho": 2528, "c": 880}, {"name": "Translucent corrugated tile", "k": 0.16, "isAir": false, "rho": 1500, "c": 1200, "rhocSource": "estimated"}, {"name": "Urea-Formaldehyde Foam — 35 kg/m³", "k": 0.049, "isAir": false, "rho": 35.0, "c": 1380.0, "rhocSource": "rights-clean:INS10"}, {"name": "Urea-Formaldehyde Foam — 75 kg/m³", "k": 0.052, "isAir": false, "rho": 75.0, "c": 1380.0, "rhocSource": "rights-clean:INS11"}, {"name": "Vinyl tile", "k": 0.573, "isAir": false, "rho": 1700, "c": 1000, "rhocSource": "estimated"}, {"name": "Wood Chips — 150 kg/m³", "k": 0.116, "isAir": false, "rho": 150.0, "c": 2000.0, "rhocSource": "rights-clean:INS12"}, {"name": "Wood-Wool Board, Gypsum-Bonded — 460 kg/m³", "k": 0.11, "isAir": false, "rho": 460.0, "c": 2000.0, "rhocSource": "rights-clean:BRD04"}, {"name": "Wood-Wool Board, Magnesia-Bonded — 370 kg/m³", "k": 0.081, "isAir": false, "rho": 370.0, "c": 2000.0, "rhocSource": "rights-clean:BRD05"}, {"name": "Wood-Wool Board, Magnesia-Bonded — 460 kg/m³", "k": 0.116, "isAir": false, "rho": 460.0, "c": 2000.0, "rhocSource": "rights-clean:BRD06"}];

const COMPONENT_PRESETS = [{"name": "100 mm Brick wall w/stucco", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Mortar", "thk": 10}, {"material": "Brick", "thk": 100}, {"material": "Mortar", "thk": 10}, {"material": "Air: Indoor air - Vertical surface", "thk": 1}]}, {"name": "100 LD concrete wall w/stucco", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Mortar", "thk": 10}, {"material": "Concrete", "thk": 100}, {"material": "Mortar", "thk": 10}, {"material": "Air: Indoor air - Vertical surface", "thk": 1}]}, {"name": "100 mm CB wall w/stucco", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Mortar", "thk": 10}, {"material": "Concrete block", "thk": 100}, {"material": "Mortar", "thk": 10}, {"material": "Air: Indoor air - Vertical surface", "thk": 1}]}, {"name": "100 mm ISO Wall", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "ISO Wall", "thk": 100}, {"material": "Air: Indoor air - Vertical surface", "thk": 1}]}, {"name": "200 mm Brick wall w/stucco", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Mortar", "thk": 10}, {"material": "Brick", "thk": 200}, {"material": "Mortar", "thk": 10}, {"material": "Air: Indoor air - Vertical surface", "thk": 1}]}, {"name": "200 LD concrete wall w/stucco", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Mortar", "thk": 10}, {"material": "Concrete", "thk": 200}, {"material": "Mortar", "thk": 10}, {"material": "Air: Indoor air - Vertical surface", "thk": 1}]}, {"name": "200 mm CB wall w/stucco", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Mortar", "thk": 10}, {"material": "Concrete block", "thk": 200}, {"material": "Mortar", "thk": 10}, {"material": "Air: Indoor air - Vertical surface", "thk": 1}]}, {"name": "100 mm concrete roof", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Concrete", "thk": 100}, {"material": "Air: Indoor air - Horizontal surface", "thk": 1}]}, {"name": "150 mm concrete roof", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Concrete", "thk": 150}, {"material": "Air: Indoor air - Horizontal surface", "thk": 1}]}, {"name": "100 mm concrete roof w/ceiling", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Concrete", "thk": 100}, {"material": "Air: In ceiling", "thk": 1}, {"material": "Gypsum, Mineral and Fiber board", "thk": 9}, {"material": "Air: Indoor air - Horizontal surface", "thk": 1}]}, {"name": "150 mm concrete roof w/ceiling", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Concrete", "thk": 150}, {"material": "Air: In ceiling", "thk": 1}, {"material": "Gypsum, Mineral and Fiber board", "thk": 9}, {"material": "Air: Indoor air - Horizontal surface", "thk": 1}]}, {"name": "300 mm concrete roof w/ceiling", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Concrete", "thk": 300}, {"material": "Air: In ceiling", "thk": 1}, {"material": "Gypsum, Mineral and Fiber board", "thk": 9}, {"material": "Air: Indoor air - Horizontal surface", "thk": 1}]}, {"name": "Slate or tile roof w/ceiling", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Slate (for Roof)", "thk": 5}, {"material": "Air: In ceiling", "thk": 1}, {"material": "Gypsum, Mineral and Fiber board", "thk": 9}, {"material": "Air: Indoor air - Horizontal surface", "thk": 1}]}, {"name": "metal roof w/ceiling", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Steel", "thk": 0.47}, {"material": "Air: In ceiling", "thk": 1}, {"material": "Gypsum, Mineral and Fiber board", "thk": 9}, {"material": "Air: Indoor air - Horizontal surface", "thk": 1}]}, {"name": "Gypsum Partition", "layers": [{"material": "Air: Indoor air - Vertical surface", "thk": 1}, {"material": "Gypsum, Mineral and Fiber board", "thk": 10}, {"material": "Air: In wall cavity", "thk": 1}, {"material": "Gypsum, Mineral and Fiber board", "thk": 10}, {"material": "Air: Indoor air - Vertical surface", "thk": 1}]}, {"name": "Concrete Partition", "layers": [{"material": "Air: Indoor air - Vertical surface", "thk": 1}, {"material": "Mortar", "thk": 10}, {"material": "Concrete", "thk": 100}, {"material": "Mortar", "thk": 10}, {"material": "Air: Indoor air - Vertical surface", "thk": 1}]}, {"name": "Window: Clear glass", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Clear glass", "thk": 6}, {"material": "Air: Indoor air - Vertical surface", "thk": 1}]}, {"name": "Window: Tea glass", "layers": [{"material": "Air: Outdoor air", "thk": 1}, {"material": "Tea glass", "thk": 6}, {"material": "Air: Indoor air - Vertical surface", "thk": 1}]}, {"name": "150 mm Concrete floor", "layers": [{"material": "Air: Indoor air - Vertical surface", "thk": 1}, {"material": "Concrete", "thk": 150}, {"material": "Air: Indoor air - Horizontal surface", "thk": 1}]}, {"name": "150 mm Concrete floor w/ceiling", "layers": [{"material": "Air: Indoor air - Vertical surface", "thk": 1}, {"material": "Concrete", "thk": 150}, {"material": "Air: In ceiling", "thk": 1}, {"material": "Gypsum, Mineral and Fiber board", "thk": 9}, {"material": "Air: Indoor air - Horizontal surface", "thk": 1}]}];

let RTS2_GLAZ=['glass6'], RTS2_FURN=['wood25'], RTS2_CARPET='carpet';
const RTS2_MAT = {
  gyp12:[12,0.16,800,1090], gyp9:[9,0.16,800,1090], plas15:[15,0.72,1860,840],
  brick100:[100,0.85,1800,840], conc100:[100,1.75,2300,900],
  conc150:[150,1.75,2300,900], tile8:[8,1.30,2300,840], ins50:[50,0.04,20,840],
  steel:[0.6,50,7800,480], glass6:[6,1.0,2500,840], carpet:[10,0.06,200,1300],
  wood25:[12.5,0.15,600,1600], airV:[null,0.16], airC:[null,0.18],
};
let RTS2_CONSTR = {
  L:{wall:['steel','ins50','airV','gyp12'], ceil:['conc100','airC','gyp9'],
     part:['gyp12','airV','gyp12'], floor:['gyp9','airC','conc100','tile8']},
  M:{wall:['plas15','brick100','plas15'], ceil:['conc100','airC','gyp9'],
     part:['plas15','brick100','plas15'], floor:['gyp9','airC','conc100','tile8']},
  H:{wall:['plas15','conc150','plas15'], ceil:['conc150'],
     part:['plas15','brick100','plas15'], floor:['conc150','tile8']},
};
const RTS2_SIG=5.670374419e-8, RTS2_TA=24, RTS2_EPS=0.9;

const RTS2_HCV=3.076, RTS2_HCU=4.040, RTS2_HCD=0.948;
const RTS3_CELLS_PER_LAYER=24, RTS3_DT=60, RTS3_RESPONSE_STEPS=9600;
const RTS3_MAX_ITER=200, RTS3_ITER_TOL=1e-7;
const RTS3_BOUNDARY_BETA=1;
const RTS3_STILL_AIR_K=0.0263, RTS3_STILL_AIR_RHO=1.1614, RTS3_STILL_AIR_CP=1007;

function rts3PhysicalLayer(code){
  const m = RTS2_MAT[code];
  if(!m) throw new Error('Unknown material code: '+code);
  if(m[0]===null){
    return {th: RTS3_STILL_AIR_K*m[1], k: RTS3_STILL_AIR_K,
            rho: RTS3_STILL_AIR_RHO, cp: RTS3_STILL_AIR_CP};
  }
  return {th: m[0]/1000, k: m[1], rho: m[2], cp: m[3]};
}

function rts3Grid(codes){
  const cells=[];
  for(const code of codes){
    const L=rts3PhysicalLayer(code);
    if(!(L.th>0 && L.k>0 && L.rho>=0 && L.cp>=0)) throw new Error('Bad layer data: '+code);
    const dx=L.th/RTS3_CELLS_PER_LAYER;
    for(let j=0;j<RTS3_CELLS_PER_LAYER;j++) cells.push({dx, k:L.k, rc:L.rho*L.cp});
  }
  if(!cells.length) throw new Error('A surface needs at least one layer.');
  return cells;
}

function rts3Thomas(lower, diag, upper, rhs, x, cp, dp){
  const n=diag.length;
  cp[0]= n>1 ? upper[0]/diag[0] : 0;
  dp[0]= rhs[0]/diag[0];
  for(let i=1;i<n;i++){
    const den=diag[i]-lower[i]*cp[i-1];
    cp[i]= i+1<n ? upper[i]/den : 0;
    dp[i]=(rhs[i]-lower[i]*dp[i-1])/den;
  }
  x[n-1]=dp[n-1];
  for(let i=n-2;i>=0;i--) x[i]=dp[i]-cp[i]*x[i+1];
}

function rts3TriangularBoundary(sec){
  if(sec<=3600) return sec/3600;
  if(sec<=7200) return 2-sec/3600;
  return 0;
}

function rts3PulseResponse(codes){
  const cells=rts3Grid(codes), n=cells.length, dt=RTS3_DT;
  const T=new Float64Array(n);
  const G=new Float64Array(Math.max(0,n-1));
  for(let i=0;i+1<n;i++)
    G[i]=2*cells[i].k*cells[i+1].k/(cells[i].dx*cells[i+1].k+cells[i+1].dx*cells[i].k);
  const beta=RTS3_BOUNDARY_BETA;
  const lower=new Float64Array(n), diag=new Float64Array(n),
        upper=new Float64Array(n), rhs=new Float64Array(n),
        x=new Float64Array(n), cpv=new Float64Array(n), dpv=new Float64Array(n);
  const near=[], far=[];
  const leftDirect  = beta*cells[0].k/(0.5*cells[0].dx);
  const rightDirect = beta*cells[n-1].k/(0.5*cells[n-1].dx);
  const leftCorr  = n>1 ? (beta-1)*G[0]   : 0;
  const rightCorr = n>1 ? (beta-1)*G[n-2] : 0;
  const perHour=Math.round(3600/dt);
  let lastNear=0, lastFar=0;
  for(let step=1; step<=RTS3_RESPONSE_STEPS; step++){
    const t=step*dt;
    if(!(t>7200 && Math.abs(lastNear)<1e-9 && Math.abs(lastFar)<1e-9)){
      const leftT=rts3TriangularBoundary(t);
      for(let i=0;i<n;i++){
        const store=cells[i].rc*cells[i].dx/dt;
        diag[i]=store; rhs[i]=store*T[i]; lower[i]=0; upper[i]=0;
      }
      for(let i=0;i+1<n;i++){
        let g=G[i];
        if(i===0 || i===n-2) g*=beta;
        diag[i]+=g; diag[i+1]+=g; upper[i]-=g; lower[i+1]-=g;
      }
      diag[0]+=leftDirect;  rhs[0]+=leftDirect*leftT;
      diag[n-1]+=rightDirect;
      rts3Thomas(lower,diag,upper,rhs,x,cpv,dpv);
      T.set(x);
      lastNear = leftDirect*(leftT-T[0])  + (n>1 ? leftCorr*(T[1]-T[0]) : 0);
      lastFar  = rightDirect*T[n-1]       + (n>1 ? rightCorr*(T[n-1]-T[n-2]) : 0);
    }
    if(step % perHour === 0){ near.push(lastNear); far.push(lastFar); }
  }
  return {near, far};
}

function rts3Fold24(v){
  const out=new Float64Array(24);
  for(let h=0;h<24;h++)
    for(let d=0; d<8; d++){ const i=h+24*d; if(i<v.length) out[h]+=v[i]; }
  return out;
}

const _rts3KernelCache = new Map();
function rts3Kernel(codes){
  const key=codes.join('|');
  if(_rts3KernelCache.has(key)) return _rts3KernelCache.get(key);
  const fwd=rts3PulseResponse(codes);
  const rev=rts3PulseResponse(codes.slice().reverse());
  const cross=rts3Fold24(fwd.far), inside=rts3Fold24(rev.near);
  let sumY=0, sumZ=0;
  for(let i=0;i<24;i++){ sumY+=cross[i]; sumZ+=inside[i]; }
  const scale = sumZ!==0 ? sumY/sumZ : 0;
  const kernel=new Float64Array(24);
  for(let i=0;i<24;i++) kernel[i]=cross[i]-inside[i]*scale;
  _rts3KernelCache.set(key, kernel);
  return kernel;
}
function rts3ClearKernelCache(){ _rts3KernelCache.clear(); }

function rts3CarrollF(areas){
  let total=0; for(const a of areas) total+=a;
  const F=areas.map(a=>1/(1-a/total));
  for(let it=0; it<10; it++){
    for(let i=0;i<F.length;i++){
      let den=0; for(let j=0;j<F.length;j++) den+=areas[j]*F[j];
      F[i]=1/(1-areas[i]*F[i]/den);
    }
  }
  return F;
}

function rts3DenseSolve(M, rhs){
  const n=rhs.length;
  const a=M.map((row,i)=>row.slice().concat(rhs[i]));
  for(let c=0;c<n;c++){
    let p=c;
    for(let r=c+1;r<n;r++) if(Math.abs(a[r][c])>Math.abs(a[p][c])) p=r;
    if(Math.abs(a[p][c])<1e-14) throw new Error('Singular heat-balance matrix.');
    const t=a[c]; a[c]=a[p]; a[p]=t;
    const s=a[c][c];
    for(let j=c;j<=n;j++) a[c][j]/=s;
    for(let r=0;r<n;r++){
      if(r===c) continue;
      const f=a[r][c];
      if(f===0) continue;
      for(let j=c;j<=n;j++) a[r][j]-=f*a[c][j];
    }
  }
  return a.map(row=>row[n]);
}

function rts2Compute(cls, carpet, furnFrac, mode, opt={}){
  const c=RTS2_CONSTR[cls];
  if(!c) throw new RangeError('cls must be L, M or H.');
  if(mode!=='nonsolar' && mode!=='solar') throw new RangeError("mode must be 'nonsolar' or 'solar'.");
  const W=opt.W||6, D=opt.D||6, H=opt.H||3;
  const g=(opt.glassFrac!==undefined)?opt.glassFrac:0.5;
  const p=(opt.partFrac!==undefined)?opt.partFrac:0.75;
  const floorLayers = carpet ? c.floor.concat([RTS2_CARPET]) : c.floor;
  const faces=[W*H, D*H, W*H, D*H];
  const spec=[];
  const add=(name,area,layers,hc,solarTarget)=>{
    if(area>1e-10) spec.push({name,area,layers,hc,solarTarget:!!solarTarget});
  };
  for(let i=0;i<4;i++){
    const aPart=faces[i]*p, aExt=faces[i]-aPart, aGl=aExt*g, aOp=aExt-aGl;
    add('ext'+(i+1),  aOp,   c.wall,    RTS2_HCV, false);
    add('win'+(i+1),  aGl,   RTS2_GLAZ, RTS2_HCV, false);
    add('part'+(i+1), aPart, c.part,    RTS2_HCV, false);
  }
  const Af=W*D;
  add('floor', Af, floorLayers, RTS2_HCU, true);
  add('ceil',  Af, c.ceil,      RTS2_HCD, false);
  const Afu=2*furnFrac*Af;
  if(Afu>1e-10) for(let k=0;k<4;k++) add('furn'+(k+1), Afu/4, RTS2_FURN, RTS2_HCV, true);
  return rts2ComputeSurfaces(spec, mode);
}

function rts2ComputeSurfaces(spec, mode){
  if(mode!=='nonsolar' && mode!=='solar') throw new RangeError("mode must be 'nonsolar' or 'solar'.");
  if(spec.length<4) throw new Error('Zone needs at least four surfaces for the Carroll network.');

  const areas=spec.map(s=>s.area);
  const geo=rts3CarrollF(areas);

  const hrBase=geo.map(F=>4*RTS2_SIG*Math.pow(300,3)/(1/F + (1-RTS2_EPS)/RTS2_EPS));

  const kernels=spec.map(s=>rts3Kernel(s.layers));
  const buildOp=(i)=>{
    const K=kernels[i], s=spec[i], M=[];
    for(let r=0;r<24;r++){
      const row=new Array(24);
      for(let cc=0;cc<24;cc++) row[cc]=-K[(r-cc+24)%24];
      row[r]+= s.hc + hr[i][r];
      M.push(row);
    }
    return M;
  };

  const Q=1000, w=new Float64Array(spec.length);
  if(mode==='nonsolar'){
    let tot=0; for(const s of spec) tot+=RTS2_EPS*s.area;
    for(let i=0;i<spec.length;i++) w[i]=RTS2_EPS*spec[i].area/tot;
  } else if(spec.some(s=>s.solarShare!==undefined)){
    for(let i=0;i<spec.length;i++) w[i]= spec[i].solarShare||0;
  } else {
    let tot=0; for(const s of spec) if(s.solarTarget) tot+=s.area;
    if(!(tot>0)) throw new Error('No surface available for the solar distribution.');
    for(let i=0;i<spec.length;i++) w[i]= spec[i].solarTarget ? spec[i].area/tot : 0;
  }

  const Ts=spec.map(()=>new Float64Array(24).fill(RTS2_TA));
  const hr=spec.map((s,i)=>new Float64Array(24).fill(hrBase[i]));
  const mrt=new Float64Array(24).fill(RTS2_TA);
  let load=new Float64Array(24), prev=new Float64Array(24), cyc=0, converged=false;

  for(cyc=1; cyc<=RTS3_MAX_ITER; cyc++){
    prev.set(load);
    for(let i=0;i<spec.length;i++){
      const s=spec[i], rhs=new Array(24);
      for(let h=0;h<24;h++){
        const qp = h===0 ? Q*w[i]/s.area : 0;
        rhs[h]= s.hc*RTS2_TA + hr[i][h]*mrt[h] + qp;
      }
      Ts[i]=Float64Array.from(rts3DenseSolve(buildOp(i), rhs));
      for(let h=0;h<24;h++){
        hr[i][h]=(0.865 + Ts[i][h]/200)*hrBase[i];
        let num=0, den=0;
        for(let j=0;j<spec.length;j++){ den+=spec[j].area*hr[j][h]; num+=spec[j].area*hr[j][h]*Ts[j][h]; }
        mrt[h]=num/den;
      }
    }
    load.fill(0);
    for(let h=0;h<24;h++)
      for(let i=0;i<spec.length;i++) load[h]+=spec[i].area*spec[i].hc*(Ts[i][h]-RTS2_TA);
    let mx=0;
    for(let h=0;h<24;h++) mx=Math.max(mx, Math.abs(load[h]-prev[h]));
    if(cyc>2 && mx<RTS3_ITER_TOL){ converged=true; break; }
  }
  let tot=0; for(let h=0;h<24;h++) tot+=load[h];
  if(!(tot>0)) throw new Error('Calculated radiant cooling load is not positive.');
  return {rtf: Array.from(load, v=>v/tot*100), balance: tot/Q, cycles: cyc,
          converged, settings:{maxIterations:RTS3_MAX_ITER, iterTolW:RTS3_ITER_TOL,
            cellsPerLayer:RTS3_CELLS_PER_LAYER, conductionStepS:RTS3_DT,
            responseSteps:RTS3_RESPONSE_STEPS, boundaryBeta:RTS3_BOUNDARY_BETA}};
}

function buildRts2MaterialsFromDatabase(){
  const byName = {};
  MATERIALS.forEach(m => { byName[m.name] = m; });
  const km = (name, fallback) => byName[name] ? byName[name].k : fallback;
  const rm = (name, fallback) => byName[name] ? byName[name].rho : fallback;
  const cm = (name, fallback) => byName[name] ? byName[name].c : fallback;
  const gypK=km('Gypsum, Mineral and Fiber board',0.16), gypR=rm('Gypsum, Mineral and Fiber board',800), gypC=cm('Gypsum, Mineral and Fiber board',1090);
  const plasK=km('Mortar',0.72), plasR=rm('Mortar',1860), plasC=cm('Mortar',840);
  const brkK=km('Brick',0.85), brkR=rm('Brick',1800), brkC=cm('Brick',840);
  const conK=km('Concrete',1.75), conR=rm('Concrete',2300), conC=cm('Concrete',900);
  const tileK=km('Ceramic tile',1.30), tileR=rm('Ceramic tile',2300), tileC=cm('Ceramic tile',840);
  const insK=km('Insulation- Fiber Glass',0.04), insR=rm('Insulation- Fiber Glass',20), insC=cm('Insulation- Fiber Glass',840);
  const stlK=km('Steel',50), stlR=rm('Steel',7800), stlC=cm('Steel',480);
  const glsK=km('Clear glass',1.0), glsR=rm('Clear glass',2500), glsC=cm('Clear glass',840);
  const wodK=km('Hardwood',0.15), wodR=rm('Hardwood',600), wodC=cm('Hardwood',1600);
  const cptK=km('Carpet',0.06), cptR=rm('Carpet',200), cptC=cm('Carpet',1300);
  const airCavity = byName['Air: In wall cavity'] ? 1/byName['Air: In wall cavity'].k : 0.16;
  const airCeil   = byName['Air: In ceiling']     ? 1/byName['Air: In ceiling'].k     : 0.18;

  const mat = {
    gyp12:[12,gypK,gypR,gypC], gyp9:[9,gypK,gypR,gypC], plas15:[15,plasK,plasR,plasC],
    brick100:[100,brkK,brkR,brkC], conc100:[100,conK,conR,conC], conc150:[150,conK,conR,conC],
    tile8:[8,tileK,tileR,tileC], ins50:[50,insK,insR,insC],
    steel:[0.6,stlK,stlR,stlC], glass6:[6,glsK,glsR,glsC], carpet:[10,cptK,cptR,cptC],
    wood25:[12.5,wodK,wodR,wodC], airV:[null,airCavity], airC:[null,airCeil],
  };
  const constr = {
    L:{wall:['steel','ins50','airV','gyp12'], ceil:['conc100','airC','gyp9'],
       part:['gyp12','airV','gyp12'], floor:['gyp9','airC','conc100','tile8']},
    M:{wall:['plas15','brick100','plas15'], ceil:['conc100','airC','gyp9'],
       part:['plas15','brick100','plas15'], floor:['gyp9','airC','conc100','tile8']},
    H:{wall:['plas15','conc150','plas15'], ceil:['conc150'],
       part:['plas15','brick100','plas15'], floor:['conc150','tile8']},
  };
  for(const k of Object.keys(RTS2_MAT)) delete RTS2_MAT[k];
  Object.assign(RTS2_MAT, mat);
  RTS2_CONSTR = constr;
  RTS2_GLAZ = ['glass6']; RTS2_FURN = ['wood25']; RTS2_CARPET = 'carpet';
  rts3ClearKernelCache();
}

const COUNTRY_TZ = [{"country": "Afghanistan", "tz": 4.5}, {"country": "Albania", "tz": 1}, {"country": "Algeria", "tz": 1}, {"country": "Andorra", "tz": 1}, {"country": "Angola", "tz": 1}, {"country": "Antigua and Barbuda", "tz": -4}, {"country": "Argentina", "tz": -3}, {"country": "Armenia", "tz": 4}, {"country": "Australia", "tz": 10}, {"country": "Austria", "tz": 1}, {"country": "Azerbaijan", "tz": 4}, {"country": "Bahamas", "tz": -5}, {"country": "Bahrain", "tz": 3}, {"country": "Bangladesh", "tz": 6}, {"country": "Barbados", "tz": -4}, {"country": "Belarus", "tz": 3}, {"country": "Belgium", "tz": 1}, {"country": "Belize", "tz": -6}, {"country": "Benin", "tz": 1}, {"country": "Bhutan", "tz": 6}, {"country": "Bolivia", "tz": -4}, {"country": "Bosnia and Herzegovina", "tz": 1}, {"country": "Botswana", "tz": 2}, {"country": "Brazil", "tz": -3}, {"country": "Brunei", "tz": 8}, {"country": "Bulgaria", "tz": 2}, {"country": "Burkina Faso", "tz": 0}, {"country": "Burundi", "tz": 2}, {"country": "Cambodia", "tz": 7}, {"country": "Cameroon", "tz": 1}, {"country": "Canada", "tz": -5}, {"country": "Central African Republic", "tz": 1}, {"country": "Chad", "tz": 1}, {"country": "Chile", "tz": -4}, {"country": "China", "tz": 8}, {"country": "Colombia", "tz": -5}, {"country": "Comoros", "tz": 3}, {"country": "Congo", "tz": 1}, {"country": "Costa Rica", "tz": -6}, {"country": "Croatia", "tz": 1}, {"country": "Cuba", "tz": -5}, {"country": "Cyprus", "tz": 2}, {"country": "Czech Republic", "tz": 1}, {"country": "Denmark", "tz": 1}, {"country": "Djibouti", "tz": 3}, {"country": "Dominica", "tz": -4}, {"country": "Dominican Republic", "tz": -4}, {"country": "Ecuador", "tz": -5}, {"country": "Egypt", "tz": 2}, {"country": "El Salvador", "tz": -6}, {"country": "Equatorial Guinea", "tz": 1}, {"country": "Eritrea", "tz": 3}, {"country": "Estonia", "tz": 2}, {"country": "Eswatini", "tz": 2}, {"country": "Ethiopia", "tz": 3}, {"country": "Fiji", "tz": 12}, {"country": "Finland", "tz": 2}, {"country": "France", "tz": 1}, {"country": "Gabon", "tz": 1}, {"country": "Gambia", "tz": 0}, {"country": "Georgia", "tz": 4}, {"country": "Germany", "tz": 1}, {"country": "Ghana", "tz": 0}, {"country": "Greece", "tz": 2}, {"country": "Grenada", "tz": -4}, {"country": "Guatemala", "tz": -6}, {"country": "Guinea", "tz": 0}, {"country": "Guinea-Bissau", "tz": 0}, {"country": "Guyana", "tz": -4}, {"country": "Haiti", "tz": -5}, {"country": "Honduras", "tz": -6}, {"country": "Hungary", "tz": 1}, {"country": "Iceland", "tz": 0}, {"country": "India", "tz": 5.5}, {"country": "Indonesia", "tz": 7}, {"country": "Iran", "tz": 3.5}, {"country": "Iraq", "tz": 3}, {"country": "Ireland", "tz": 0}, {"country": "Israel", "tz": 2}, {"country": "Italy", "tz": 1}, {"country": "Jamaica", "tz": -5}, {"country": "Japan", "tz": 9}, {"country": "Jordan", "tz": 3}, {"country": "Kazakhstan", "tz": 6}, {"country": "Kenya", "tz": 3}, {"country": "Kiribati", "tz": 12}, {"country": "Kuwait", "tz": 3}, {"country": "Kyrgyzstan", "tz": 6}, {"country": "Laos", "tz": 7}, {"country": "Latvia", "tz": 2}, {"country": "Lebanon", "tz": 2}, {"country": "Lesotho", "tz": 2}, {"country": "Liberia", "tz": 0}, {"country": "Libya", "tz": 2}, {"country": "Liechtenstein", "tz": 1}, {"country": "Lithuania", "tz": 2}, {"country": "Luxembourg", "tz": 1}, {"country": "Madagascar", "tz": 3}, {"country": "Malawi", "tz": 2}, {"country": "Malaysia", "tz": 8}, {"country": "Maldives", "tz": 5}, {"country": "Mali", "tz": 0}, {"country": "Malta", "tz": 1}, {"country": "Marshall Islands", "tz": 12}, {"country": "Mauritania", "tz": 0}, {"country": "Mauritius", "tz": 4}, {"country": "Mexico", "tz": -6}, {"country": "Micronesia", "tz": 10}, {"country": "Moldova", "tz": 2}, {"country": "Monaco", "tz": 1}, {"country": "Mongolia", "tz": 8}, {"country": "Montenegro", "tz": 1}, {"country": "Morocco", "tz": 0}, {"country": "Mozambique", "tz": 2}, {"country": "Myanmar", "tz": 6.5}, {"country": "Namibia", "tz": 2}, {"country": "Nauru", "tz": 12}, {"country": "Nepal", "tz": 5.75}, {"country": "Netherlands", "tz": 1}, {"country": "New Zealand", "tz": 12}, {"country": "Nicaragua", "tz": -6}, {"country": "Niger", "tz": 1}, {"country": "Nigeria", "tz": 1}, {"country": "North Korea", "tz": 9}, {"country": "North Macedonia", "tz": 1}, {"country": "Norway", "tz": 1}, {"country": "Oman", "tz": 4}, {"country": "Pakistan", "tz": 5}, {"country": "Palau", "tz": 9}, {"country": "Panama", "tz": -5}, {"country": "Papua New Guinea", "tz": 10}, {"country": "Paraguay", "tz": -4}, {"country": "Peru", "tz": -5}, {"country": "Philippines", "tz": 8}, {"country": "Poland", "tz": 1}, {"country": "Portugal", "tz": 0}, {"country": "Qatar", "tz": 3}, {"country": "Romania", "tz": 2}, {"country": "Russia", "tz": 3}, {"country": "Rwanda", "tz": 2}, {"country": "Saint Kitts and Nevis", "tz": -4}, {"country": "Saint Lucia", "tz": -4}, {"country": "Saint Vincent and the Grenadines", "tz": -4}, {"country": "Samoa", "tz": 13}, {"country": "San Marino", "tz": 1}, {"country": "Sao Tome and Principe", "tz": 0}, {"country": "Saudi Arabia", "tz": 3}, {"country": "Senegal", "tz": 0}, {"country": "Serbia", "tz": 1}, {"country": "Seychelles", "tz": 4}, {"country": "Sierra Leone", "tz": 0}, {"country": "Singapore", "tz": 8}, {"country": "Slovakia", "tz": 1}, {"country": "Slovenia", "tz": 1}, {"country": "Solomon Islands", "tz": 11}, {"country": "Somalia", "tz": 3}, {"country": "South Africa", "tz": 2}, {"country": "South Sudan", "tz": 2}, {"country": "Spain", "tz": 1}, {"country": "Sri Lanka", "tz": 5.5}, {"country": "Sudan", "tz": 2}, {"country": "Suriname", "tz": -3}, {"country": "Sweden", "tz": 1}, {"country": "Switzerland", "tz": 1}, {"country": "Syria", "tz": 3}, {"country": "Taiwan", "tz": 8}, {"country": "Tajikistan", "tz": 5}, {"country": "Tanzania", "tz": 3}, {"country": "Thailand", "tz": 7}, {"country": "Timor-Leste", "tz": 9}, {"country": "Togo", "tz": 0}, {"country": "Tonga", "tz": 13}, {"country": "Trinidad and Tobago", "tz": -4}, {"country": "Tunisia", "tz": 1}, {"country": "Turkey", "tz": 3}, {"country": "Turkmenistan", "tz": 5}, {"country": "Tuvalu", "tz": 12}, {"country": "Uganda", "tz": 3}, {"country": "Ukraine", "tz": 2}, {"country": "United Arab Emirates", "tz": 4}, {"country": "United Kingdom", "tz": 0}, {"country": "United States", "tz": -5}, {"country": "Uruguay", "tz": -3}, {"country": "Uzbekistan", "tz": 5}, {"country": "Vanuatu", "tz": 11}, {"country": "Vatican City", "tz": 1}, {"country": "Venezuela", "tz": -4}, {"country": "Vietnam", "tz": 7}, {"country": "Yemen", "tz": 3}, {"country": "Zambia", "tz": 2}, {"country": "Zimbabwe", "tz": 2}];

async function parseWeatherFile(file, countryTzTable) {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });

  const sheet = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: null });
  const aoa = normalizeSheet(raw);
  return extractWeatherData(aoa, countryTzTable);
}

function norm(v) {
  if (typeof v === 'string') {
    return v.replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
  }
  return v;
}

function normalizeSheet(aoa) {
  return aoa.map((row) => (row ? row.map(norm) : row));
}

function isNum(v) {
  return typeof v === 'number' && !isNaN(v);
}

function findRow(aoa, predicate, from = 0) {
  for (let r = from; r < aoa.length; r++) {
    const row = aoa[r];
    if (row && row.some(predicate)) return r;
  }
  return -1;
}

function findCol(row, predicate) {
  if (!row) return -1;
  for (let c = 0; c < row.length; c++) {
    if (predicate(row[c])) return c;
  }
  return -1;
}

function eq(label) {
  return (v) => v === label;
}

function contains(sub) {
  return (v) => typeof v === 'string' && v.indexOf(sub) !== -1;
}

function findRowWithAll(aoa, labels, from = 0) {
  for (let r = from; r < aoa.length; r++) {
    const row = aoa[r];
    if (!row) continue;
    const ok = labels.every((lab) => row.some((v) => v === lab));
    if (ok) return r;
  }
  return -1;
}

function findNextNumericRow(aoa, from, maxLookahead = 10) {
  for (let r = from; r < Math.min(aoa.length, from + maxLookahead); r++) {
    if (aoa[r] && isNum(aoa[r][0])) return r;
  }
  return -1;
}

function extractMonthlyAfterLabel_withAnnualGap(aoa, label) {
  const r = findRow(aoa, eq(label));
  if (r === -1) return null;
  const c = findCol(aoa[r], eq(label));
  return aoa[r].slice(c + 2, c + 14);
}

function extractMonthlyAfterLabel_noGap(aoa, label, from = 0) {
  const r = findRow(aoa, eq(label), from);
  if (r === -1) return null;
  const c = findCol(aoa[r], eq(label));
  return aoa[r].slice(c + 1, c + 13);
}

function extractStationInfo(aoa, countryTzTable) {

  const handbookRow = findRow(aoa, (v) => typeof v === 'string' && /ASHRAE Handbook/i.test(v));
  let handbookYear = null;
  if (handbookRow !== -1) {
    const cell = aoa[handbookRow].find((v) => typeof v === 'string' && /ASHRAE Handbook/i.test(v));
    const m = String(cell).match(/(\d{4})/);
    if (m) handbookYear = parseInt(m[1], 10);
  }

  const latRow = findRow(aoa, (v) => typeof v === 'string' && v.indexOf('Lat:') === 0);

  const stationRow = findRow(aoa, contains('WMO:'));
  let name = null, wmo = null, country = null;
  if (stationRow !== -1) {
    const cell = aoa[stationRow].find((v) => typeof v === 'string' && v.indexOf('WMO:') !== -1);
    const m = String(cell).match(/^(.*?)\s*\(WMO:\s*(\d+)\)/i);
    if (m) {
      name = m[1].trim();
      wmo = m[2];

      const parts = name.split(',');
      if (parts.length > 1) country = parts[parts.length - 1].trim();
    }
  }

  if (name === null && latRow > 0) {
    const candidateRow = aoa[latRow - 1];
    const candidateCell = candidateRow && candidateRow.find((v) => typeof v === 'string' && v.trim().length > 0);
    if (candidateCell) {
      name = candidateCell.trim();
      const parts = name.split(',');
      if (parts.length > 1) country = parts[parts.length - 1].trim();
    }
  }

  let lat = null, lon = null, hemisphere = null, elev = null;
  if (latRow !== -1) {
    for (const cell of aoa[latRow]) {
      if (typeof cell !== 'string') continue;
      let m;
      if ((m = cell.match(/^Lat:\s*([\d.]+)([NS])/i))) {
        lat = parseFloat(m[1]);
        if (m[2].toUpperCase() === 'S') lat = -lat;
      }
      else if ((m = cell.match(/^Lon:\s*([\d.]+)([EW])/i))) { lon = parseFloat(m[1]); hemisphere = m[2].toUpperCase(); }
      else if ((m = cell.match(/^Elev:\s*([\d.-]+)/i))) elev = parseFloat(m[1]);
    }
  }

  let tzParsed = null;
  const tzRow = findRow(aoa, contains('Time zone:'));
  if (tzRow !== -1) {
    const cell = aoa[tzRow].find((v) => typeof v === 'string' && v.indexOf('Time zone:') !== -1);
    const m = String(cell).match(/Time zone:\s*([\d.+-]+)/i);
    if (m) tzParsed = parseFloat(m[1]);
  }

  const tz = tzParsed;
  const tzSource = 'parsed';

  const fictitious = wmo === '000000' && /FICTITIOUS/i.test(name || '');
  return { name, lat, lon, hemisphere, elev, tz, tzParsed, tzSource, wmo, country, handbookYear, fictitious };
}

function extractHeatingDesign(aoa) {
  const headerRow = findRowWithAll(aoa, ['Coldest Month', 'Heating DB']);
  if (headerRow === -1) return null;
  const dataRow = findNextNumericRow(aoa, headerRow + 1);
  if (dataRow === -1) return null;
  const d = aoa[dataRow];
  return {
    coldestMonth: d[0],
    heatingDB_99_6: d[1],
    heatingDB_99: d[2],
  };
}

function extractCoolingDesign(aoa) {
  const headerRow = findRow(aoa, eq('Cooling DB/MCWB'));
  if (headerRow === -1) return null;
  const dataRow = findNextNumericRow(aoa, headerRow + 1);
  if (dataRow === -1) return null;
  const d = aoa[dataRow];
  return {
    hottestMonth: d[0],
    dbRangeAnnual: d[1],
    cooling_0_4: { db: d[2], mcwb: d[3] },
    cooling_1:   { db: d[4], mcwb: d[5] },
    cooling_2:   { db: d[6], mcwb: d[7] },
  };
}

function extractMonthlyDBAvg(aoa) {
  return extractMonthlyAfterLabel_withAnnualGap(aoa, 'DBAvg');
}

function extractMonthlyDesignDB_MCWB(aoa) {
  const sectionRow = findRow(aoa, contains('Monthly Design Dry Bulb and Mean Coincident Wet Bulb'));
  if (sectionRow === -1) return null;

  const keys = ['p0_4', 'p2', 'p5'];
  const db = {}, mcwb = {};
  let searchFrom = sectionRow;
  for (let i = 0; i < 3; i++) {
    const dbRow = findRow(aoa, eq('DB'), searchFrom);
    if (dbRow === -1) break;
    const dbCol = findCol(aoa[dbRow], eq('DB'));
    db[keys[i]] = aoa[dbRow].slice(dbCol + 1, dbCol + 13);
    const mcwbRow = dbRow + 1;
    const mcwbCol = findCol(aoa[mcwbRow], eq('MCWB'));
    mcwb[keys[i]] = mcwbCol !== -1 ? aoa[mcwbRow].slice(mcwbCol + 1, mcwbCol + 13) : null;
    searchFrom = mcwbRow + 1;
  }
  if (!db.p0_4) return null;
  return { db, mcwb };
}

function extractMonthlyDesignWB_MCDB(aoa) {
  const sectionRow = findRow(aoa, contains('Monthly Design Wet Bulb and Mean Coincident Dry Bulb'));
  if (sectionRow === -1) return null;
  const keys = ['p0_4', 'p2', 'p5'];
  const wb = {}, mcdb = {};
  let searchFrom = sectionRow;
  for (let i = 0; i < 3; i++) {
    const wbRow = findRow(aoa, eq('WB'), searchFrom);
    if (wbRow === -1) break;
    const wbCol = findCol(aoa[wbRow], eq('WB'));
    wb[keys[i]] = aoa[wbRow].slice(wbCol + 1, wbCol + 13);
    const mcdbRow = wbRow + 1;
    const mcdbCol = findCol(aoa[mcdbRow], eq('MCDB'));
    mcdb[keys[i]] = mcdbCol !== -1 ? aoa[mcdbRow].slice(mcdbCol + 1, mcdbCol + 13) : null;
    searchFrom = mcdbRow + 1;
  }
  if (!wb.p0_4) return null;
  return { wb, mcdb };
}

function extractMeanDailyRange(aoa) {

  const sectionRow = findRow(aoa, contains('Mean Daily Temperature Range'));
  if (sectionRow === -1) return { mdbr: null, mcwbr: null };
  const mdbr = extractMonthlyAfterLabel_noGap(aoa, 'MDBR', sectionRow);

  const mcwbr = extractMonthlyAfterLabel_noGap(aoa, 'MCWBR', sectionRow);
  return { mdbr, mcwbr };
}

function extractClearSkyOpticalDepths(aoa) {
  const sectionRow = findRow(aoa, contains('Clear Sky Solar Irradiance'));
  if (sectionRow === -1) return { taub: null, taud: null };
  const taubRow = findRow(aoa, eq('taub'), sectionRow);
  if (taubRow === -1) return { taub: null, taud: null };
  const taubCol = findCol(aoa[taubRow], eq('taub'));
  const taub = aoa[taubRow].slice(taubCol + 2, taubCol + 14);
  const taudRow = taubRow + 1;
  const taudCol = findCol(aoa[taudRow], eq('taud'));
  const taud = taudCol !== -1 ? aoa[taudRow].slice(taudCol + 2, taudCol + 14) : null;
  return { taub, taud };
}

const REQUIRED_SECTIONS = [
  ['heating', extractHeatingDesign],
  ['cooling', extractCoolingDesign],
  ['monthlyDBAvg', extractMonthlyDBAvg],
  ['_designDB_MCWB', extractMonthlyDesignDB_MCWB],
];

function extractWeatherData(aoa, countryTzTable) {
  const errors = [];
  const result = {};

  const station = extractStationInfo(aoa, countryTzTable);
  const stationValid = station.name && isNum(station.lat) && isNum(station.lon);
  if (!stationValid) errors.push('station');
  result.station = stationValid ? station : null;
  if (stationValid && station.tz == null) {

    errors.push(`tz (uploaded file has no "Time zone:" line — please enter it manually)`);
  }

  for (const [key, fn] of REQUIRED_SECTIONS) {
    const val = fn(aoa);
    if (val === null || val === undefined) errors.push(key);
    result[key] = val;
  }

  const designDB_MCWB = result._designDB_MCWB;
  result.monthlyDesignDB = designDB_MCWB ? designDB_MCWB.db : null;
  result.monthlyDesignMCWB = designDB_MCWB ? designDB_MCWB.mcwb : null;
  delete result._designDB_MCWB;

  const designWB_MCDB = extractMonthlyDesignWB_MCDB(aoa);
  result.monthlyDesignWB = designWB_MCDB ? designWB_MCDB.wb : null;
  result.monthlyDesignMCDB = designWB_MCDB ? designWB_MCDB.mcdb : null;
  result.meanDailyRange = extractMeanDailyRange(aoa);
  result.clearSkyOpticalDepths = extractClearSkyOpticalDepths(aoa);

  if (!result.monthlyDesignWB) errors.push('monthlyDesignWB (optional)');
  if (!result.meanDailyRange?.mdbr) errors.push('meanDailyRange.mdbr (optional)');
  if (!result.clearSkyOpticalDepths?.taub) errors.push('clearSkyOpticalDepths.taub (optional)');
  if (!result.clearSkyOpticalDepths?.taud) errors.push('clearSkyOpticalDepths.taud (optional)');

  result.errors = errors;
  result.isValid = result.station && result.heating && result.cooling &&
    result.monthlyDBAvg && result.monthlyDesignDB && result.monthlyDesignMCWB;

  return result;
}

const PDR_PROFILE_24 = [
  88, 92, 95, 98, 100, 98, 91, 74, 55, 38, 23, 13,
  5, 0, 0, 6, 14, 24, 39, 50, 59, 68, 75, 82,
];

function hourlyOutdoorTempForMonth(designDB_p0_4, mdbr) {
  return PDR_PROFILE_24.map((pdr) => designDB_p0_4 - mdbr * pdr / 100);
}

function generateHourlyOutdoorTempAllMonths(weatherData) {
  const designDB = weatherData.monthlyDesignDB?.p0_4;
  const mdbr = weatherData.mdbr;
  if (!designDB || !mdbr) {
    throw new Error('generateHourlyOutdoorTempAllMonths: weatherData is missing monthlyDesignDB.p0_4 or mdbr');
  }
  const result = [];
  for (let m = 0; m < 12; m++) {
    result.push(hourlyOutdoorTempForMonth(designDB[m], mdbr[m]));
  }
  return result;
}

const DEG = Math.PI / 180;
const toRad = (d) => d * DEG;
const toDeg = (r) => r / DEG;

function dayOfYear(year, month, day) {
  const start = Date.UTC(year, 0, 1);
  const d = Date.UTC(year, month - 1, day);
  return Math.round((d - start) / 86400000);
}

function equationOfTime(n) {
  const g1 = toRad(360 * n / 365);
  const g2 = toRad(720 * n / 365);
  return 2.2918 * (0.0075 + 0.1868 * Math.cos(g1) - 3.2077 * Math.sin(g1)
    - 1.4615 * Math.cos(g2) - 4.089 * Math.sin(g2));
}

function solarDeclination(n) {
  return 23.45 * Math.sin(2 * Math.PI * (n + 1 + 284) / 365);
}

function extraterrestrialIrradiance(n) {
  return (Math.cos(2 * Math.PI * (n + 1 - 3) / 365) * 0.033 + 1) * 1367;
}

function airMassExponents(taub, taud) {
  const ab = 1.454 - 0.406 * taub - 0.268 * taud + 0.021 * taub * taud;
  const ad = 0.507 + 0.205 * taub - 0.08 * taud - 0.19 * taub * taud;
  return { ab, ad };
}

function surfaceIrradiance(hour, n, lat, lon, hemisphere, tz, taub, taud, surfaceAzimuth, tilt) {
  const ET = equationOfTime(n);
  const delta = solarDeclination(n);
  const E0 = extraterrestrialIrradiance(n);
  const { ab, ad } = airMassExponents(taub, taud);
  const LSM = tz * 15;

  const lonSigned = hemisphere === 'W' ? -lon : lon;
  let AST = hour + ET / 60 + (lonSigned - LSM) / 15;
  AST = ((AST % 24) + 24) % 24;

  const H = 15 * (AST - 12);

  const sinBeta = Math.cos(toRad(lat)) * Math.cos(toRad(delta)) * Math.cos(toRad(H))
    + Math.sin(toRad(lat)) * Math.sin(toRad(delta));
  const beta = toDeg(Math.asin(Math.max(-1, Math.min(1, sinBeta))));

  const phi = toDeg(Math.atan2(
    Math.sin(toRad(H)) * Math.cos(toRad(delta)),
    Math.cos(toRad(H)) * Math.cos(toRad(delta)) * Math.sin(toRad(lat)) - Math.sin(toRad(delta)) * Math.cos(toRad(lat))
  ));

  const m = beta <= 0 ? 38 : 1 / (Math.sin(toRad(beta)) + 0.50572 * Math.pow(6.07995 + beta, -1.6364));

  const Eb = beta < 0 ? 0 : E0 * Math.exp(-taub * Math.pow(m, ab));
  const Ed = beta < 0 ? 0 : E0 * Math.exp(-taud * Math.pow(m, ad));

  const gamma = (((phi - surfaceAzimuth + 180) % 360) + 360) % 360 - 180;

  const cosTheta = Math.cos(toRad(beta)) * Math.cos(toRad(gamma)) * Math.sin(toRad(tilt))
    + Math.sin(toRad(beta)) * Math.cos(toRad(tilt));
  const theta = toDeg(Math.acos(Math.max(-1, Math.min(1, cosTheta))));

  const Etb = Math.cos(toRad(theta)) > 0 ? Eb * Math.cos(toRad(theta)) : 0;

  const Y = Math.max(0.45, 0.55 + 0.437 * Math.cos(toRad(theta)) + 0.313 * Math.pow(Math.cos(toRad(theta)), 2));

  const Etd = tilt <= 90
    ? Ed * (Y * Math.sin(toRad(tilt)) + Math.cos(toRad(tilt)))
    : Ed * Y * Math.sin(toRad(tilt));

  const Etr = (Eb * Math.sin(toRad(beta)) + Ed) * 0.2 * (1 - Math.cos(toRad(tilt))) / 2;

  const Et = Etb + Etd + Etr;

  return { Et, altitude: beta, azimuth: phi };
}

function ctsBuildMesh(layers) {
  const resolved = layers
    .map(l => {
      const mat = MATERIALS.find(m => m.name === l.material);
      if (!mat) throw new RangeError('Unknown material: ' + l.material);

      const hasOverride = typeof l.kOverride === 'number' && isFinite(l.kOverride) && l.kOverride > 0;
      const k = hasOverride ? l.kOverride : mat.k;
      return { mat, thickness: parseFloat(l.thickness), k };
    })
    .filter(Boolean);

  if (resolved.length === 0) return null;

  let Rout = null, Rin = null;
  let bodyStart = 0, bodyEnd = resolved.length;
  if (resolved[0].mat.isAir) { Rout = 1 / resolved[0].k; bodyStart = 1; }
  if (resolved.length > 1 && resolved[resolved.length - 1].mat.isAir) { Rin = 1 / resolved[resolved.length - 1].k; bodyEnd = resolved.length - 1; }
  if (Rout === null || Rin === null) return null;

  const nodesC = [0];
  const resistances = [];
  let pendingHalfCell = 0;

  for (let i = bodyStart; i < bodyEnd; i++) {
    const { mat, thickness, k } = resolved[i];
    if (mat.isAir) {

      pendingHalfCell += 1 / k;
      continue;
    }
    if (!(thickness > 0)) return null;
    if (mat.rho == null || mat.c == null) return null;
    const thk = thickness / 1000;
    const nCells = Math.max(2, Math.ceil(thk / 0.015));
    const dx = thk / nCells;
    const cellR = dx / k;
    const cellC = mat.rho * mat.c * dx;
    for (let c = 0; c < nCells; c++) {
      nodesC.push(cellC);
      resistances.push(pendingHalfCell + cellR / 2);
      pendingHalfCell = cellR / 2;
    }
  }
  if (nodesC.length < 2) return null;
  nodesC.push(0);
  resistances.push(pendingHalfCell);

  return { nodesC, resistances, Rout, Rin };
}

const CTS3_CELLS_PER_LAYER = 6, CTS3_DT = 60, CTS3_RESPONSE_STEPS = 9600;
const CTS3_CUTOFF = 1e-9, CTS3_U_TOL = 1e-3;
const CTS3_STILL_AIR_K = 0.0263, CTS3_STILL_AIR_RC = 1.1614 * 1007;

function ctsTriangularPulse(seconds) {
  if (seconds <= 3600) return seconds / 3600;
  if (seconds <= 7200) return 2 - seconds / 3600;
  return 0;
}

function ctsResolveLayers(layers) {
  const out = [];
  for (const l of layers) {
    const mat = MATERIALS.find(m => m.name === l.material);
    if (!mat) throw new RangeError('Unknown material: ' + l.material);
    const hasOverride = typeof l.kOverride === 'number' && isFinite(l.kOverride) && l.kOverride > 0;
    const k = hasOverride ? l.kOverride : mat.k;
    if (!(k > 0)) return null;
    if (mat.isAir) { out.push({ resistance: 1 / k }); continue; }
    const thk = parseFloat(l.thickness) / 1000;
    if (!(thk > 0)) return null;
    if (mat.rho == null || mat.c == null) return null;
    out.push({ thickness: thk, k, rho: mat.rho, cp: mat.c });
  }
  return out.length ? out : null;
}

function ctsGrid(resolved) {
  const cells = [];
  for (const L of resolved) {
    const th = (L.resistance !== undefined) ? CTS3_STILL_AIR_K * L.resistance : L.thickness;
    const k  = (L.resistance !== undefined) ? CTS3_STILL_AIR_K : L.k;
    const rc = (L.resistance !== undefined) ? CTS3_STILL_AIR_RC : L.rho * L.cp;
    if (!(th > 0 && k > 0)) return null;
    const dx = th / CTS3_CELLS_PER_LAYER;
    for (let j = 0; j < CTS3_CELLS_PER_LAYER; j++) cells.push({ dx, k, rc });
  }
  return cells.length ? cells : null;
}

function computeCtsFromLayers(layers) {

  if (!ctsBuildMesh(layers)) return null;
  const resolved = ctsResolveLayers(layers);
  if (!resolved) return null;
  const cells = ctsGrid(resolved);
  if (!cells) return null;

  const n = cells.length, dt = CTS3_DT;
  const T = new Float64Array(n);
  const G = new Float64Array(Math.max(0, n - 1));
  for (let i = 0; i + 1 < n; i++)
    G[i] = 2 * cells[i].k * cells[i + 1].k /
           (cells[i].dx * cells[i + 1].k + cells[i + 1].dx * cells[i].k);
  const lower = new Float64Array(n), diag = new Float64Array(n),
        upper = new Float64Array(n), rhs = new Float64Array(n),
        x = new Float64Array(n), cp = new Float64Array(n), dp = new Float64Array(n);
  const leftDirect  = cells[0].k / (0.5 * cells[0].dx);
  const rightDirect = cells[n - 1].k / (0.5 * cells[n - 1].dx);
  const perHour = Math.round(3600 / dt);
  const far = [];
  let lastFar = 0, decayed = false;

  for (let step = 1; step <= CTS3_RESPONSE_STEPS; step++) {
    const t = step * dt;
    if (!(t > 7200 && Math.abs(lastFar) < CTS3_CUTOFF)) {
      const drive = ctsTriangularPulse(t);
      for (let i = 0; i < n; i++) {
        const store = cells[i].rc * cells[i].dx / dt;
        diag[i] = store; rhs[i] = store * T[i]; lower[i] = 0; upper[i] = 0;
      }
      for (let i = 0; i + 1 < n; i++) {
        const g = G[i];
        diag[i] += g; diag[i + 1] += g; upper[i] -= g; lower[i + 1] -= g;
      }
      diag[0] += leftDirect;  rhs[0] += leftDirect * drive;
      diag[n - 1] += rightDirect;

      cp[0] = n > 1 ? upper[0] / diag[0] : 0;
      dp[0] = rhs[0] / diag[0];
      for (let i = 1; i < n; i++) {
        const den = diag[i] - lower[i] * cp[i - 1];
        cp[i] = i + 1 < n ? upper[i] / den : 0;
        dp[i] = (rhs[i] - lower[i] * dp[i - 1]) / den;
      }
      x[n - 1] = dp[n - 1];
      for (let i = n - 2; i >= 0; i--) x[i] = dp[i] - cp[i] * x[i + 1];
      T.set(x);
      lastFar = rightDirect * T[n - 1];
    } else if (!decayed) { decayed = true; }
    if (step % perHour === 0) far.push(lastFar);
  }

  const cross = new Float64Array(24);
  for (let h = 0; h < 24; h++)
    for (let d = 0; d < 8; d++) { const i = h + 24 * d; if (i < far.length) cross[h] += far[i]; }

  let U = 0; for (let h = 0; h < 24; h++) U += cross[h];
  if (!(U > 0)) return null;

  let Rtot = 0;
  for (const L of resolved) Rtot += (L.resistance !== undefined) ? L.resistance : L.thickness / L.k;
  const uExact = Rtot > 0 ? 1 / Rtot : NaN;
  const uRelError = isFinite(uExact) ? Math.abs(U - uExact) / uExact : NaN;

  const cts = Array.from(cross, v => 100 * v / U);

  const converged = isFinite(uRelError) && uRelError < CTS3_U_TOL;
  return { cts, converged, cycles: far.length, uWm2K: U, uExactWm2K: uExact,
           uRelError, responseDecayed: decayed };
}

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

function calcOutputSummary(p) {
  const designTotal = p.designSensible + p.designLatent;

  const RSHR = designTotal > 0 ? p.designSensible / designTotal : null;
  const TSHR = RSHR;

  const deltaT = p.roomTemp - p.supplyAirTemp;
  const supplyAirFlowLs = deltaT > 0 ? p.designSensible / (1.23 * deltaT) : null;

  return {
    designSensible: p.designSensible,
    designLatent: p.designLatent,
    designTotal,
    RSHR,
    TSHR,
    supplyAirFlowLs,
  };
}

const _counters = {};
function nextId(type) {
  _counters[type] = (_counters[type] || 0) + 1;
  return `${type}${_counters[type]}`;
}

function newLayer(materialName = '', thicknessMm = null) {
  return { material: materialName, thicknessMm };
}

function newWall() {
  return {
    id: nextId('wall'),
    exposure: 'N',
    wallTypeName: null,
    wallCtsId: null,
    layers: [],
    uFactor: null,
    area: null,
    tilt: 90,
    surfaceColor: 'Dark',
  };
}

function newWindow() {
  return {
    id: nextId('window'),
    exposure: 'N',
    glassTypeName: null,
    layers: [],
    uFactor: null,
    area: null,
    tilt: 90,
    shading: 'w/o shading',
  };
}

function newRoof() {
  return {
    id: nextId('roof'),
    roofTypeName: null,
    roofCtsId: null,
    layers: [],
    uFactor: null,
    area: null,
    surfaceColor: 'Dark',
    tilt: 0,
    roofDirection: null,
  };
}

function newCeiling() {
  return {
    id: nextId('ceiling'),
    area: null,
    layers: [],
    uFactor: null,
    adjacentSpace: null,
    excludeFromBlockLoad: false,
  };
}

function newPartition() {
  return {
    id: nextId('partition'),
    area: null,
    layers: [],
    uFactor: null,
    adjacentSpace: null,
    excludeFromBlockLoad: false,
  };
}

function newFloor() {
  return {
    id: nextId('floor'),
    area: null,
    layers: [],
    uFactor: null,
    adjacentSpace: null,
    excludeFromBlockLoad: false,
  };
}

function newOccupant() {
  return {
    id: nextId('occupant'),
    count: null,
    activityLevel: null,
    usageProfile: 1,
  };
}

function newLighting() {
  return {
    id: nextId('lighting'),
    lpd: null,
    watt: null,
    fixtureType: null,
    usageProfile: 1,
  };
}

function newEquipment() {
  return {
    id: nextId('equip'),
    sensible: null,
    latent: null,
    coolingType: null,
    usageProfile: 1,
  };
}

function newMisc() {
  return {
    id: nextId('misc'),
    sensible: null,
    latent: null,
    usageProfile: 1,
  };
}

function createDefaultRoomState() {
  return {
    meta: {
      language: 'en',
      unit: 'SI',
    },

    project: {
      projectName: '',
      buildingName: '',
      roomName: '',
      calculatedBy: '',
    },

    location: {
      source: null,
      country: 'Thailand',
      province: null,
      uploadedFileName: null,
      weatherData: null,
      calculatedMonth: null,
    },

    room: {
      length: null,
      width: null,
      ceilingHeight: null,
      area: null,
      volume: null,
      roomTemp: 24,
      relativeHumidity: 50,
      rtsZoneType: null,
      occupancyCategory: null,
    },

    walls: [newWall()],
    windows: [newWindow()],
    roofs: [newRoof()],
    ceilings: [],
    partitions: [],
    floors: [],

    occupants: [newOccupant()],
    lighting: [newLighting()],
    equipment: [newEquipment()],
    miscellaneous: [newMisc()],

    outdoorAir: {
      byRegulation: { ratePerArea: null, area: null, flowLs: null },
      by621: { lsPerPerson: null, lsPerM2: null, flowLs: null },
      byLeakage: { roomPressurePa: null, leakageAreaM2: null, airLeakageLs: null },
      summary: {
        enteredFlowLs: null,
        usageProfile: 1,
        allOutsideAirSystem: false,
      },
      introductionMethod: null,
      treatmentSystem: 'none',
      treatmentParams: {

        temperatureC: null,
        relativeHumidityPct: null,
        temperatureEfficiencyPct: null,
        enthalpyEfficiencyPct: null,
      },
    },

    safetyFactors: {
      ductLossPct: 5,
      fanTotalPressurePa: null,
      overallSafetyFactorPct: 10,
    },

    usageProfiles: {
      1: [0,0,0,0,0,0,0,1,1,1,1,0.5,1,1,1,1,1,0,0,0,0,0,0,0],
      2: Array(24).fill(1),
      3: Array(24).fill(1),
      4: Array(24).fill(1),
      5: Array(24).fill(1),
      6: Array(24).fill(1),
      7: Array(24).fill(1),
      8: Array(24).fill(1),
      9: Array(24).fill(1),
      10: Array(24).fill(1),
    },

    results: null,
  };
}

function recomputeRoomGeometry(state) {
  const { length, width, ceilingHeight } = state.room;
  state.room.area = (length > 0 && width > 0) ? length * width : null;
  state.room.volume = (state.room.area && ceilingHeight > 0) ? state.room.area * ceilingHeight : null;
}

function recomputeLightingWatt(state) {
  state.lighting.forEach((l) => {
    l.watt = (l.lpd > 0 && state.room.area > 0) ? l.lpd * state.room.area : null;
  });
}

const COMPONENT_FACTORIES = {
  wall: newWall, window: newWindow, roof: newRoof,
  ceiling: newCeiling, partition: newPartition, floor: newFloor,
  occupant: newOccupant, lighting: newLighting, equip: newEquipment, misc: newMisc,
};
const COMPONENT_STATE_KEY = {
  wall: 'walls', window: 'windows', roof: 'roofs',
  ceiling: 'ceilings', partition: 'partitions', floor: 'floors',
  occupant: 'occupants', lighting: 'lighting', equip: 'equipment', misc: 'miscellaneous',
};

function addComponent(state, type) {
  const factory = COMPONENT_FACTORIES[type];
  const key = COMPONENT_STATE_KEY[type];
  if (!factory || !key) throw new Error(`Unknown component type: ${type}`);
  const row = factory();
  state[key].push(row);
  return row;
}

function removeComponent(state, type, id) {
  const key = COMPONENT_STATE_KEY[type];
  const list = state[key];
  const idx = list.findIndex((r) => r.id === id);
  if (idx === -1) return;
  if (list.length > 1) {
    list.splice(idx, 1);
  } else {
    list[idx] = { ...COMPONENT_FACTORIES[type](), id };
  }
}

buildRts2MaterialsFromDatabase();

const RTS_COOLING_LOAD_VERSION = '2.1.1';
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    RTS_COOLING_LOAD_VERSION,
    shgcTau,
    shgcNormTau,
    shgcHemisphericalShapeIntegral,
    shgcHemispherical,
    rts3PhysicalLayer,
    rts3Grid,
    rts3Thomas,
    rts3TriangularBoundary,
    rts3PulseResponse,
    rts3Fold24,
    rts3Kernel,
    rts3ClearKernelCache,
    rts3CarrollF,
    rts3DenseSolve,
    rts2Compute,
    rts2ComputeSurfaces,
    buildRts2MaterialsFromDatabase,
    parseWeatherFile,
    norm,
    normalizeSheet,
    isNum,
    findRow,
    findCol,
    eq,
    contains,
    findRowWithAll,
    findNextNumericRow,
    extractMonthlyAfterLabel_withAnnualGap,
    extractMonthlyAfterLabel_noGap,
    extractStationInfo,
    extractHeatingDesign,
    extractCoolingDesign,
    extractMonthlyDBAvg,
    extractMonthlyDesignDB_MCWB,
    extractMonthlyDesignWB_MCDB,
    extractMeanDailyRange,
    extractClearSkyOpticalDepths,
    extractWeatherData,
    hourlyOutdoorTempForMonth,
    generateHourlyOutdoorTempAllMonths,
    dayOfYear,
    equationOfTime,
    solarDeclination,
    extraterrestrialIrradiance,
    airMassExponents,
    surfaceIrradiance,
    ctsBuildMesh,
    ctsTriangularPulse,
    ctsResolveLayers,
    ctsGrid,
    computeCtsFromLayers,
    solAirTemp,
    heatInput,
    convolve24,
    calcOpaqueSurfaceCoolingLoad24,
    calcOpaqueSurfaceCoolingLoad12Month,
    shgcAtAngle,
    windowHourGain,
    calcWindowCoolingLoad24,
    calcWindowCoolingLoad12Month,
    calcOccupantLoad24,
    calcLightingLoad24,
    calcEquipmentLoad24,
    calcMiscLoad24,
    pwsExact,
    pws,
    humidityRatio,
    rhFromHumidityRatio,
    atmosphericPressure,
    tadpResidual,
    solveTadp,
    hourlyOutdoorRHForMonth,
    calcOutdoorAirLoad24,
    moistAirEnthalpy,
    calcOutdoorAirLoad24WithTreatment,
    combineRoomLoad12Month,
    calcOutputSummary,
    nextId,
    newLayer,
    newWall,
    newWindow,
    newRoof,
    newCeiling,
    newPartition,
    newFloor,
    newOccupant,
    newLighting,
    newEquipment,
    newMisc,
    createDefaultRoomState,
    recomputeRoomGeometry,
    recomputeLightingWatt,
    addComponent,
    removeComponent,
    SHGC_CURVE_COEFFS,
    SHGC_CURVE_INFO,
    SHGC_TABLE,
    MATERIALS,
    COMPONENT_PRESETS,
    RTS2_GLAZ,
    RTS2_MAT,
    RTS2_CONSTR,
    RTS2_SIG,
    RTS2_HCV,
    RTS3_CELLS_PER_LAYER,
    RTS3_MAX_ITER,
    RTS3_BOUNDARY_BETA,
    RTS3_STILL_AIR_K,
    COUNTRY_TZ,
    REQUIRED_SECTIONS,
    PDR_PROFILE_24,
    DEG,
    toRad,
    toDeg,
    CTS3_CELLS_PER_LAYER,
    CTS3_CUTOFF,
    CTS3_STILL_AIR_K,
    ACTIVITY_LEVELS,
    LIGHTING_FIXTURES,
    EQUIPMENT_COOLING_TYPES,
    COMPONENT_FACTORIES,
    COMPONENT_STATE_KEY
  };
}
