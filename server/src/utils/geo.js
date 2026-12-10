import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const geoJsonPath = path.resolve(__dirname, '../data/samarinda-districts.geojson');
const samarindaGeoJson = JSON.parse(fs.readFileSync(geoJsonPath, 'utf8'));

export const SAMARINDA_CENTER = { lat: -0.502179, lng: 117.153709 };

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

export const haversineDistance = (lat1, lon1, lat2, lon2) => {
  const toRad = (value) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lon2 - lon1);
  const value = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
};

export const detectSamarindaDistrict = (lat, lng) => {
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) return null;

  for (const feature of samarindaGeoJson.features) {
    if (pointInGeometry(numLng, numLat, feature.geometry)) {
      return feature.properties.name;
    }
  }
  return null;
};

export const isInsideSamarindaGeofence = (lat, lng) => {
  const district = detectSamarindaDistrict(lat, lng);
  return {
    isInside: Boolean(district),
    district,
  };
};

export const getSamarindaGeoJson = () => samarindaGeoJson;

export default {
  SAMARINDA_CENTER,
  BASECAMP_SAMARINDA,
  SAMARINDA_DISTRICTS,
  haversineDistance,
  detectSamarindaDistrict,
  isInsideSamarindaGeofence,
  getSamarindaGeoJson,
};
