'use strict';
const fs = require('fs'), path = require('path');
const VERSION = process.argv[2] || JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8')).version;
const SRC = path.join(__dirname, 'src');
const order = fs.readFileSync(path.join(SRC, 'ORDER'), 'utf8').trim().split('\n');

const HEADER = `'use strict';
`;

let body = '';
for (const name of order) {
  const text = fs.readFileSync(path.join(SRC, name), 'utf8').replace(/\s+$/, '') + '\n';
  body += '\n' + text;
}

const names = [...body.matchAll(/^(?:async\s+)?function\s+(\w+)/gm)].map(m => m[1])
  .concat([...body.matchAll(/^(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=/gm)].map(m => m[1]));
const pub = names.filter(n => !n.startsWith('_'));
const dup = pub.filter((n, i) => pub.indexOf(n) !== i);
if (dup.length) throw new Error('duplicate top-level names: ' + dup.join(', '));

const FOOTER = `
buildRts2MaterialsFromDatabase();

const RTS_COOLING_LOAD_VERSION = '${VERSION}';
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    RTS_COOLING_LOAD_VERSION,
${pub.map(n => '    ' + n).join(',\n')}
  };
}
`;

const out = path.join(__dirname, 'rts-cooling-load.js');
fs.writeFileSync(out, HEADER + body + FOOTER);
console.log(`wrote ${out}: ${order.length} modules, ${pub.length} exports, version ${VERSION}`);
