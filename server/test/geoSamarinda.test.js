import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMARINDA_DISTRICTS,
  BASECAMP_SAMARINDA,
  detectSamarindaDistrict,
  isInsideSamarindaGeofence,
  getSamarindaGeoJson,
} from '../src/utils/geo.js';

test('GeoJSON Samarinda memuat tepat 10 Kecamatan administratif resmi', () => {
  const fc = getSamarindaGeoJson();
  assert.equal(fc.type, 'FeatureCollection');
  assert.equal(fc.features.length, 10);
  const names = fc.features.map((f) => f.properties.name).sort();
  assert.deepEqual(names, [...SAMARINDA_DISTRICTS].sort());
});

test('Point-in-Polygon mendeteksi titik dalam Kota Samarinda beserta kecamatannya', () => {
  const basecamp = isInsideSamarindaGeofence(BASECAMP_SAMARINDA.lat, BASECAMP_SAMARINDA.lng);
  assert.equal(basecamp.isInside, true);
  assert.equal(basecamp.district, 'Sungai Kunjang');

  const samarindaKota = isInsideSamarindaGeofence(-0.4948, 117.1492);
  assert.equal(samarindaKota.isInside, true);
  assert.equal(samarindaKota.district, 'Samarinda Kota');

  const samarindaUlu = isInsideSamarindaGeofence(-0.4830, 117.1360);
  assert.equal(samarindaUlu.isInside, true);
  assert.equal(samarindaUlu.district, 'Samarinda Ulu');

  const sungaiPinang = isInsideSamarindaGeofence(-0.4721, 117.1611);
  assert.equal(sungaiPinang.isInside, true);
  assert.equal(sungaiPinang.district, 'Sungai Pinang');

  const palaran = isInsideSamarindaGeofence(-0.5601, 117.1722);
  assert.equal(palaran.isInside, true);
  assert.equal(palaran.district, 'Palaran');

  const utara = isInsideSamarindaGeofence(-0.3820, 117.2450);
  assert.equal(utara.isInside, true);
  assert.equal(utara.district, 'Samarinda Utara');
});

test('Point-in-Polygon menolak titik di luar Kota Samarinda (Balikpapan & Tenggarong)', () => {
  const balikpapan = isInsideSamarindaGeofence(-1.2379, 116.8529);
  assert.equal(balikpapan.isInside, false);
  assert.equal(balikpapan.district, null);

  const tenggarong = isInsideSamarindaGeofence(-0.4150, 116.9890);
  assert.equal(tenggarong.isInside, false);
  assert.equal(tenggarong.district, null);

  assert.equal(detectSamarindaDistrict('invalid', null), null);
});
