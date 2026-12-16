'use strict';
const e = require('../rts-cooling-load.js');
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const sum = a => a.reduce((x, y) => x + y, 0);

const optA = { W: 22, D: 2, H: 2.6, glassFrac: 0.12, partFrac: 0.75, dt: 60, iters: 4, maxCyc: 80 };
const ns = e.rts2Compute('M', false, 0, 'nonsolar', optA);
const so = e.rts2Compute('M', false, 0, 'solar', optA);
ok(ns.rtf[0].toFixed(3) === '14.413', `nonsolar RTF hour 0 = ${ns.rtf[0].toFixed(3)} % (ref 14.413)`);
ok(so.rtf[0].toFixed(3) === '16.252', `solar RTF hour 0 = ${so.rtf[0].toFixed(3)} % (ref 16.252)`);
ok(Math.abs(ns.balance - 1) < 1e-6 && Math.abs(so.balance - 1) < 1e-6,
   `energy balance ${ns.balance.toFixed(7)} / ${so.balance.toFixed(7)} (must equal 1 within 1e-6)`);
ok(Math.abs(sum(ns.rtf) - 100) < 1e-6 && Math.abs(sum(so.rtf) - 100) < 1e-6, 'each RTF series sums to 100 %');

const ref = { L: [44.0, 35.6], M: [28.5, 22.6], H: [24.4, 19.5] };
for (const c of ['L', 'M', 'H']) for (const [k, carpet] of [[0, true], [1, false]]) {
  const r = e.rts2Compute(c, carpet, 0.5, 'nonsolar',
    { W: 6, D: 6, H: 3, glassFrac: 0.5, partFrac: 0.75, dt: 60, iters: 4, maxCyc: 80 });
  ok(r.rtf[0].toFixed(1) === ref[c][k].toFixed(1),
     `6x6x3 class ${c}, carpet=${carpet}: RTF hour 0 = ${r.rtf[0].toFixed(1)} % (ref ${ref[c][k]})`);
}

const g = { name: 'Dbl 6mm LE CLR', shgc0: 0.35, curve: 'D' };
ok(e.shgcAtAngle(g, 40).toFixed(15) === '0.332692405831735', `SHGC(40 deg) = ${e.shgcAtAngle(g, 40).toFixed(15)}`);
ok(e.shgcNormTau('D', 40).toFixed(15) === '0.950549730947814', `normalised tau_D(40 deg) = ${e.shgcNormTau('D', 40).toFixed(15)}`);
ok(e.shgcHemisphericalShapeIntegral('D').toFixed(15) === '0.434647093771825',
   `hemispherical shape integral S(D) = ${e.shgcHemisphericalShapeIntegral('D').toFixed(15)}`);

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

let rejected = false;
try { e.computeCtsFromLayers([{ material: 'No such material', thickness: 100 }]); } catch (err) { rejected = err instanceof RangeError; }
ok(rejected, 'computeCtsFromLayers rejects an unknown material name (RangeError)');

console.log(`TOTAL pass=${pass} fail=${fail}`);
process.exit(fail ? 1 : 0);
