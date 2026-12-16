export function parseValidLatLon(lat, lon) {
  if (lat === null || lat === undefined || lat === '' || lon === null || lon === undefined || lon === '') {
    return null;
  }
  const nLat = Number(lat);
  const nLon = Number(lon);
  if (
    !Number.isFinite(nLat) ||
    !Number.isFinite(nLon) ||
    Math.abs(nLat) > 90 ||
    Math.abs(nLon) > 180 ||
    (nLat === 0 && nLon === 0)
  ) {
    return null;
  }
  return [nLat, nLon];
}
