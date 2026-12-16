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
