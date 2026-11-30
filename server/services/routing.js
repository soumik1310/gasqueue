const EARTH_RADIUS_KM = 6371;
const toRadians = (degrees) => (degrees * Math.PI) / 180;

// Straight-line distance in km between two { lat, lng } points (Haversine formula)
export function haversineKm(a, b) {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

// Total trip length: depot -> each stop in order -> back to depot
export function routeDistance(depot, stops) {
  if (stops.length === 0) return 0;
  let total = haversineKm(depot, stops[0]);
  for (let i = 1; i < stops.length; i++) {
    total += haversineKm(stops[i - 1], stops[i]);
  }
  return total + haversineKm(stops[stops.length - 1], depot);
}