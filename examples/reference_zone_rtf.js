'use strict';
const e = require('../rts-cooling-load.js');

Object.assign(e.RTS2_MAT, {
  A3: [2, 44.998, 7688.996, 419],
  B1: [null, 0.176],
  B3: [50.8, 0.043, 32.004, 841],
  B7: [25.4, 0.121, 593, 2512],
  C14: [100, 0.173, 641.006, 841],
  E1: [19.05, 0.727, 1601.6, 841],
  E4: [null, 0.176083188908146],
  E5: [19.05, 0.061, 481.003, 841],
  F20: [null, 0.48092485549133],
  W1: [6, 0.9, 0, 0],
});
e.rts3ClearKernelCache();

const HC = t => (t < 45 ? 1.25 : t <= 135 ? 4.67946 : 4.37);

const ZONE = [
  ['South wall', 90, 12.5415, ['A3', 'B3', 'B1', 'E1']],
  ['South window', 90, 12.5415, ['W1']],
  ['East wall', 90, 12.5415, ['E1', 'B1', 'E1']],
  ['North wall', 90, 25.083, ['E1', 'B1', 'E1']],
  ['West wall', 90, 12.5415, ['E1', 'B1', 'E1']],
  ['Ceiling', 0, 41.805, ['C14', 'E4', 'E5'], ['F20', 'C14', 'E4', 'E5']],
  ['Floor', 180, 41.805, ['E5', 'E4', 'C14'], ['E5', 'E4', 'C14', 'F20']],
  ['Furniture', 180, 20.9025, ['B7']],
];
const spec = carpet => ZONE.map(([name, tilt, area, L, Lc]) => ({
  name, area, layers: carpet && Lc ? Lc : L, hc: HC(tilt), solarShare: tilt === 180 ? 0.5 : 0,
}));

const cases = [['no carpet, nonsolar', false, 'nonsolar'], ['no carpet, solar', false, 'solar'],
               ['carpet, nonsolar', true, 'nonsolar'], ['carpet, solar', true, 'solar']];
const res = cases.map(([, carpet, mode]) => e.rts2ComputeSurfaces(spec(carpet), mode));
console.log('hour,' + cases.map(c => c[0]).join(','));
for (let h = 0; h < 24; h++) console.log(h + ',' + res.map(r => r.rtf[h].toFixed(6)).join(','));
console.log('energy balance,' + res.map(r => r.balance.toFixed(7)).join(','));
console.log('converged,' + res.map(r => r.converged).join(','));
