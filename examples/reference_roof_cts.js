'use strict';
const e = require('../rts-cooling-load.js');

const add = m => { if (!e.MATERIALS.some(x => x.name === m.name)) e.MATERIALS.push(m); };
add({ name: 'REF A0 outside film',   k: 1 / 0.059, isAir: true });
add({ name: 'REF F08 metal surface', k: 45.284, rho: 7832.773, c: 502 });
add({ name: 'REF B17 insulation',    k: 0.043,  rho: 90.998,   c: 841 });
add({ name: 'REF E4 ceiling air',    k: 1 / 0.176083188908146, isAir: true });
add({ name: 'REF G01 gypsum board',  k: 0.16,   rho: 800.897,  c: 1088 });
add({ name: 'REF F03 inside film',   k: 1 / 0.162, isAir: true });

const layers = [
  { material: 'REF A0 outside film',   thickness: 0 },
  { material: 'REF F08 metal surface', thickness: 0.8 },
  { material: 'REF B17 insulation',    thickness: 8 },
  { material: 'REF E4 ceiling air',    thickness: 0 },
  { material: 'REF G01 gypsum board',  thickness: 15.9 },
  { material: 'REF F03 inside film',   thickness: 0 },
];
const r = e.computeCtsFromLayers(layers);
console.log('hour,CTS (%)');
r.cts.forEach((v, h) => console.log(h + ',' + v.toPrecision(12)));
console.log('U from response (W/m2K),' + r.uWm2K.toPrecision(10));
console.log('U = 1/sum(R) (W/m2K),' + r.uExactWm2K.toPrecision(10));
console.log('relative U error,' + r.uRelError.toExponential(3));
