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
