// Regression checks for the RTS Cooling Load engine (no external data needed).
// Reference values were produced by the same solvers in the ezyRTS web
// application and are used here only to detect unintended changes.
// Run: node test/regression.js
'use strict';
const e = require('../rts-cooling-load.js');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const sum = a => a.reduce((x, y) => x + y, 0);

// Radiant time factors — long narrow zone, construction class M, no carpet
const optA = { W: 22, D: 2, H: 2.6, glassFrac: 0.12, partFrac: 0.75, dt: 60, iters: 4, maxCyc: 80 };
const ns = e.rts2Compute('M', false, 0, 'nonsolar', optA);
const so = e.rts2Compute('M', false, 0, 'solar', optA);
ok(ns.rtf[0].toFixed(3) === '14.413', `nonsolar RTF hour 0 = ${ns.rtf[0].toFixed(3)} % (ref 14.413)`);
ok(so.rtf[0].toFixed(3) === '16.252', `solar RTF hour 0 = ${so.rtf[0].toFixed(3)} % (ref 16.252)`);
ok(Math.abs(ns.balance-1) < 1e-6 && Math.abs(so.balance-1) < 1e-6,
   `energy balance ${ns.balance.toFixed(6)} / ${so.balance.toFixed(6)} (within 1e-6 of unity)`);
ok(ns.converged && so.converged, 'both reference zones converge');
ok(Math.abs(sum(ns.rtf) - 100) < 1e-6 && Math.abs(sum(so.rtf) - 100) < 1e-6, 'each RTF series sums to 100 %');

// 6 m x 6 m x 3 m zone, 50 % glazing, furniture fraction 0.5
const ref = { L: [44.0, 35.6], M: [28.5, 22.6], H: [24.4, 19.5] };
for (const c of ['L', 'M', 'H']) for (const [k, carpet] of [[0, true], [1, false]]) {
  const r = e.rts2Compute(c, carpet, 0.5, 'nonsolar',
    { W: 6, D: 6, H: 3, glassFrac: 0.5, partFrac: 0.75, dt: 60, iters: 4, maxCyc: 80 });
  ok(r.rtf[0].toFixed(1) === ref[c][k].toFixed(1),
     `6x6x3 class ${c}, carpet=${carpet}: RTF hour 0 = ${r.rtf[0].toFixed(1)} % (ref ${ref[c][k]})`);
}

// Angle-dependent SHGC, curve D
const g = { name: 'Dbl 6mm LE CLR', shgc0: 0.35, curve: 'D' };
ok(e.shgcAtAngle(g, 40).toFixed(15) === '0.332692405831735', `SHGC(40 deg) = ${e.shgcAtAngle(g, 40).toFixed(15)}`);
ok(e.shgcNormTau('D', 40).toFixed(15) === '0.950549730947814', `normalised tau_D(40 deg) = ${e.shgcNormTau('D', 40).toFixed(15)}`);
ok(e.shgcHemisphericalShapeIntegral('D').toFixed(15) === '0.434647093771825',
   `hemispherical shape integral S(D) = ${e.shgcHemisphericalShapeIntegral('D').toFixed(15)}`);

// Conduction time factors — U identity and sum = 100 % for every preset assembly
let worst = 0, best = Infinity, worstName = '', n = 0, sums = true;
for (const p of e.COMPONENT_PRESETS) {
  const r = e.computeCtsFromLayers(p.layers.map(l => ({ material: l.material, thickness: l.thk })));
  if (!r) continue; n++;
  const err = Math.abs(r.uRelError);
  if (err > worst) { worst = err; worstName = p.name; }
  best = Math.min(best, err);
  if (Math.abs(sum(r.cts) - 100) > 1e-6) sums = false;
}
ok(n === e.COMPONENT_PRESETS.length && worst < 1e-3,
   `CTS U = 1/R identity over ${n} presets: |relative error| ${best.toExponential(2)} to ${worst.toExponential(2)}` +
   ` (largest: ${worstName}; acceptance tolerance 1e-3)`);
ok(sums, 'each CTS series sums to 100 %');

// v2.1.0 explicit surface assemblies and solar distribution.
const surfaces = [
  { name: 'floor', area: 36, layers: e.RTS2_CONSTR.M.floor, hc: 3, solarTarget: true },
  { name: 'ceiling', area: 36, layers: e.RTS2_CONSTR.M.ceil, hc: 3 },
  ...[1, 2, 3, 4].map(i => ({ name: 'wall'+i, area: 18, layers: e.RTS2_CONSTR.M.wall, hc: e.RTS2_HCV }))
];
const solarArea = e.rts2ComputeSurfaces(surfaces, 'solar');
const solarShare = e.rts2ComputeSurfaces(surfaces.map((s, i) => ({...s, solarShare: i===0 ? 1 : 0})), 'solar');
const wallShare = e.rts2ComputeSurfaces(surfaces.map((s, i) => ({...s, solarShare: i===2 ? 1 : 0})), 'solar');
const customNs = e.rts2ComputeSurfaces(surfaces, 'nonsolar');
ok([solarArea, solarShare, wallShare, customNs].every(r => r.converged && Math.abs(r.balance-1)<1e-6 && Math.abs(sum(r.rtf)-100)<1e-6),
   'custom surface assemblies converge and conserve energy');
ok(solarArea.rtf.every((v, i) => Math.abs(v-solarShare.rtf[i])<1e-10), 'explicit floor solar share matches area distribution');
ok(Math.abs(wallShare.rtf[0]-solarShare.rtf[0])>1e-3, 'changing the solar target changes the response');
assert.throws(() => e.rts2ComputeSurfaces(surfaces, 'invalid'), RangeError);
assert.throws(() => e.rts2ComputeSurfaces(surfaces.slice(0, 3), 'nonsolar'), /at least four/);
assert.throws(() => e.rts2ComputeSurfaces(surfaces.map(s => ({...s, solarTarget: false})), 'solar'), /No surface/);
ok(true, 'custom surface solver rejects invalid mode, too few surfaces and missing solar target');

ok(e.RTS_COOLING_LOAD_VERSION===require('../package.json').version && e.RTS_COOLING_LOAD_VERSION==='2.1.0', 'engine and package versions agree');
ok(JSON.stringify(e.PDR_PROFILE_24)===JSON.stringify([88,92,95,98,100,98,91,74,55,38,23,13,5,0,0,6,14,24,39,50,59,68,75,82]),
   'hourly outdoor temperature range profile matches v2.1.0');

// Browser script loading must remain usable without CommonJS or a DOM.
const browser = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../rts-cooling-load.js'), 'utf8'), browser);
ok(vm.runInContext("RTS_COOLING_LOAD_VERSION==='2.1.0' && typeof rts2ComputeSurfaces==='function' && shgcAtAngle({shgc0:0.35,curve:'D'},40)>0", browser),
   'browser globals load and calculate without CommonJS or a DOM');

console.log(`TOTAL pass=${pass} fail=${fail}`);
process.exit(fail ? 1 : 0);
