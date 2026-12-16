const PDR_PROFILE_24 = [
  88, 92, 95, 98, 100, 98, 91, 74, 55, 38, 23, 13,
  5, 0, 0, 6, 14, 24, 39, 50, 59, 68, 75, 82,
];

function hourlyOutdoorTempForMonth(designDB_p0_4, mdbr) {
  return PDR_PROFILE_24.map((pdr) => designDB_p0_4 - mdbr * pdr / 100);
}

function generateHourlyOutdoorTempAllMonths(weatherData) {
  const designDB = weatherData.monthlyDesignDB?.p0_4;
  const mdbr = weatherData.mdbr;
  if (!designDB || !mdbr) {
    throw new Error('generateHourlyOutdoorTempAllMonths: weatherData is missing monthlyDesignDB.p0_4 or mdbr');
  }
  const result = [];
  for (let m = 0; m < 12; m++) {
    result.push(hourlyOutdoorTempForMonth(designDB[m], mdbr[m]));
  }
  return result;
}
