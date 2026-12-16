'use strict';
const e = require('../rts-cooling-load.js');
const fs = require('fs'), path = require('path');
const geoms = [[6, 6, 3], [22, 2, 2.6], [3, 3, 2.4], [20, 20, 4]];
const out = ['W,D,H,class,carpet,furnFrac,glassFrac,partFrac,mode,r0,r1,balance,iterations,converged'];
let n = 0, conv = 0, maxIt = 0, maxDev = 0;
for (const [W, D, H] of geoms) for (const cls of ['L', 'M', 'H']) for (const carpet of [false, true])
for (const furn of [0, 0.5, 1]) for (const glass of [0.1, 0.5, 0.9]) for (const part of [0, 0.75])
for (const mode of ['nonsolar', 'solar']) {
  const r = e.rts2Compute(cls, carpet, furn, mode, { W, D, H, glassFrac: glass, partFrac: part });
  out.push([W, D, H, cls, carpet, furn, glass, part, mode, r.rtf[0].toFixed(4), r.rtf[1].toFixed(4),
            r.balance.toFixed(9), r.cycles, r.converged].join(','));
  n++; if (r.converged) conv++; maxIt = Math.max(maxIt, r.cycles);
  maxDev = Math.max(maxDev, Math.abs(r.balance - 1));
}
fs.writeFileSync(path.join(__dirname, 'rtf_sweep_results.csv'), out.join('\n') + '\n');
console.log(`cases ${n}, converged ${conv}, max iterations ${maxIt}, max |balance - 1| ${maxDev.toExponential(2)}`);
const ok = conv === n && maxDev < 1e-6;
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
