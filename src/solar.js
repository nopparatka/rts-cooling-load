const DEG = Math.PI / 180;
const toRad = (d) => d * DEG;
const toDeg = (r) => r / DEG;

function dayOfYear(year, month, day) {
  const start = Date.UTC(year, 0, 1);
  const d = Date.UTC(year, month - 1, day);
  return Math.round((d - start) / 86400000);
}

function equationOfTime(n) {
  const g1 = toRad(360 * n / 365);
  const g2 = toRad(720 * n / 365);
  return 2.2918 * (0.0075 + 0.1868 * Math.cos(g1) - 3.2077 * Math.sin(g1)
    - 1.4615 * Math.cos(g2) - 4.089 * Math.sin(g2));
}

function solarDeclination(n) {
  return 23.45 * Math.sin(2 * Math.PI * (n + 1 + 284) / 365);
}

function extraterrestrialIrradiance(n) {
  return (Math.cos(2 * Math.PI * (n + 1 - 3) / 365) * 0.033 + 1) * 1367;
}

function airMassExponents(taub, taud) {
  const ab = 1.454 - 0.406 * taub - 0.268 * taud + 0.021 * taub * taud;
  const ad = 0.507 + 0.205 * taub - 0.08 * taud - 0.19 * taub * taud;
  return { ab, ad };
}

function surfaceIrradiance(hour, n, lat, lon, hemisphere, tz, taub, taud, surfaceAzimuth, tilt) {
  const ET = equationOfTime(n);
  const delta = solarDeclination(n);
  const E0 = extraterrestrialIrradiance(n);
  const { ab, ad } = airMassExponents(taub, taud);
  const LSM = tz * 15;

  const lonSigned = hemisphere === 'W' ? -lon : lon;
  let AST = hour + ET / 60 + (lonSigned - LSM) / 15;
  AST = ((AST % 24) + 24) % 24;

  const H = 15 * (AST - 12);

  const sinBeta = Math.cos(toRad(lat)) * Math.cos(toRad(delta)) * Math.cos(toRad(H))
    + Math.sin(toRad(lat)) * Math.sin(toRad(delta));
  const beta = toDeg(Math.asin(Math.max(-1, Math.min(1, sinBeta))));

  const phi = toDeg(Math.atan2(
    Math.sin(toRad(H)) * Math.cos(toRad(delta)),
    Math.cos(toRad(H)) * Math.cos(toRad(delta)) * Math.sin(toRad(lat)) - Math.sin(toRad(delta)) * Math.cos(toRad(lat))
  ));

  const m = beta <= 0 ? 38 : 1 / (Math.sin(toRad(beta)) + 0.50572 * Math.pow(6.07995 + beta, -1.6364));

  const Eb = beta < 0 ? 0 : E0 * Math.exp(-taub * Math.pow(m, ab));
  const Ed = beta < 0 ? 0 : E0 * Math.exp(-taud * Math.pow(m, ad));

  const gamma = (((phi - surfaceAzimuth + 180) % 360) + 360) % 360 - 180;

  const cosTheta = Math.cos(toRad(beta)) * Math.cos(toRad(gamma)) * Math.sin(toRad(tilt))
    + Math.sin(toRad(beta)) * Math.cos(toRad(tilt));
  const theta = toDeg(Math.acos(Math.max(-1, Math.min(1, cosTheta))));

  const Etb = Math.cos(toRad(theta)) > 0 ? Eb * Math.cos(toRad(theta)) : 0;

  const Y = Math.max(0.45, 0.55 + 0.437 * Math.cos(toRad(theta)) + 0.313 * Math.pow(Math.cos(toRad(theta)), 2));

  const Etd = tilt <= 90
    ? Ed * (Y * Math.sin(toRad(tilt)) + Math.cos(toRad(tilt)))
    : Ed * Y * Math.sin(toRad(tilt));

  const Etr = (Eb * Math.sin(toRad(beta)) + Ed) * 0.2 * (1 - Math.cos(toRad(tilt))) / 2;

  const Et = Etb + Etd + Etr;

  return { Et, altitude: beta, azimuth: phi };
}
