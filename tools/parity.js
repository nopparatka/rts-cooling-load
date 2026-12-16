const path=require('path'); const acorn=require('acorn');
const [a,b]=process.argv.slice(2).map(p=>require(path.resolve(p)));
const tok=s=>[...acorn.tokenizer(s,{ecmaVersion:'latest'})].map(t=>t.type.label+':'+(t.value===undefined?'':String(t.value))).join(' ');
let nf=0,nc=0,bad=[];
for(const k of Object.keys(a)){ if(k==='RTS_COOLING_LOAD_VERSION')continue;
  if(!(k in b)){bad.push(k+' missing');continue;}
  if(typeof a[k]==='function'){nf++; if(tok(a[k].toString())!==tok(b[k].toString())) bad.push(k);}
  else {nc++; if(JSON.stringify(a[k])!==JSON.stringify(b[k])) bad.push(k+' (data)');}
}
const extra=Object.keys(b).filter(k=>!(k in a));
console.log(`${nf} functions token-identical, ${nc} constants deep-equal; differences: ${bad.length?bad.join(', '):'none'}; extra exports in new: ${extra.join(', ')||'none'}`);
process.exit(bad.length?1:0);
