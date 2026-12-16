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
