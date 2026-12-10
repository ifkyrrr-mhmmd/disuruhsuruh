import rawSamarindaGeoJson from '../data/samarinda-districts.geojson?raw';

export const SAMARINDA_GEOJSON = JSON.parse(rawSamarindaGeoJson);

export const SAMARINDA_CENTER = {
  lat: -0.502179,
  lng: 117.153709,
};

export const BASECAMP_SAMARINDA = {
  name: 'Basecamp disuruhsuruh Samarinda',
  address: 'Perumahan Citra Griya, Jl. Adam Malik, Karang Asam Ilir, Kec. Sungai Kunjang, Kota Samarinda',
  district: 'Sungai Kunjang',
  lat: -0.513781,
  lng: 117.1095202,
};

export const SAMARINDA_DISTRICTS = [
  'Loa Janan Ilir',
  'Palaran',
  'Samarinda Ilir',
  'Samarinda Kota',
  'Samarinda Seberang',
  'Samarinda Ulu',
  'Samarinda Utara',
  'Sambutan',
  'Sungai Kunjang',
  'Sungai Pinang',
];

export const SAMARINDA_PRESETS = [
  { name: 'Mall Lembuswana', lat: -0.4948, lng: 117.1492 },
  { name: 'Pasar Segiri', lat: -0.4902, lng: 117.1422 },
  { name: 'Kampus Unmul Gn. Kelua', lat: -0.4721, lng: 117.1611 },
  { name: 'Big Mall Samarinda', lat: -0.5218, lng: 117.1219 },
  { name: 'Samarinda Seberang (Bung Tomo)', lat: -0.5312, lng: 117.1405 },
  { name: 'Palaran', lat: -0.5601, lng: 117.1722 },
];

const pointInRing = (lng, lat, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = (yi > lat) !== (yj > lat)
      && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
};

const pointInPolygonCoords = (lng, lat, polygonCoords) => {
  if (!polygonCoords || polygonCoords.length === 0) return false;
  if (!pointInRing(lng, lat, polygonCoords[0])) return false;
  for (let i = 1; i < polygonCoords.length; i += 1) {
    if (pointInRing(lng, lat, polygonCoords[i])) return false;
  }
  return true;
};

const pointInGeometry = (lng, lat, geometry) => {
  if (!geometry) return false;
  if (geometry.type === 'Polygon') {
    return pointInPolygonCoords(lng, lat, geometry.coordinates);
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.some((poly) => pointInPolygonCoords(lng, lat, poly));
  }
  return false;
};

export function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function detectSamarindaDistrict(lat, lng) {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) return null;

  for (const feature of SAMARINDA_GEOJSON.features) {
    if (pointInGeometry(numLng, numLat, feature.geometry)) {
      return feature.properties?.name || null;
    }
  }
  return null;
}

export function isInsideSamarindaGeofence(lat, lng) {
  const district = detectSamarindaDistrict(lat, lng);
  const distFromCenter = haversineDistance(SAMARINDA_CENTER.lat, SAMARINDA_CENTER.lng, lat, lng);
  return {
    isInside: Boolean(district),
    district,
    distanceFromCenterKm: Math.round(distFromCenter * 10) / 10,
  };
}

export default {
  SAMARINDA_GEOJSON,
  SAMARINDA_CENTER,
  BASECAMP_SAMARINDA,
  SAMARINDA_DISTRICTS,
  SAMARINDA_PRESETS,
  haversineDistance,
  detectSamarindaDistrict,
  isInsideSamarindaGeofence,
};
