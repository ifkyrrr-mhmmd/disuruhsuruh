import React, { useMemo } from 'react';
import { MapContainer, Marker, Polyline, TileLayer } from 'react-leaflet';
import { SAMARINDA_CENTER } from '../../utils/geo';
import MapSearchBox from '../map/MapSearchBox';
import { BoundsAdjuster, MapClickHandler, SamarindaBoundaryLayer } from '../map/MapControllers';
import { DROPOFF_ICON, PICKUP_ICON } from '../map/mapIcons';

export default function MitraShoppingMap({ order, point, route, required, onSelectPoint }) {
  const storeLat = point?.lat ?? order.pickup_lat;
  const storeLng = point?.lng ?? order.pickup_lng;
  const orderLat = order.dropoff_lat;
  const orderLng = order.dropoff_lng;
  const points = useMemo(() => ({
    store: storeLat != null && storeLng != null ? [Number(storeLat), Number(storeLng)] : null,
    destination: orderLat != null && orderLng != null ? [Number(orderLat), Number(orderLng)] : null,
  }), [storeLat, storeLng, orderLat, orderLng]);
  const bounds = useMemo(() => [points.store, points.destination].filter(Boolean), [points]);

  return (
    <section className="space-y-2" aria-labelledby="mitra-shopping-title">
      <h3 id="mitra-shopping-title" className="text-sm font-bold text-stone-900">Titik toko aktual</h3>
      <p className="text-xs text-stone-600">
        {required ? 'Pilih titik toko untuk menghitung tarif.' : 'Jika toko berubah, pilih titik baru.'} Cari toko atau ketuk peta. B menandai tujuan pelanggan.
      </p>
      <MapSearchBox searchPlaceholder="Cari titik toko aktual" onSelectLocation={onSelectPoint} />
      <div className="isolate h-56 overflow-hidden rounded-xl border border-stone-200 sm:h-64">
        <MapContainer center={points.destination || [SAMARINDA_CENTER.lat, SAMARINDA_CENTER.lng]} zoom={13} scrollWheelZoom={false} className="h-full w-full" aria-label="Peta lokasi toko dan pelanggan">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <SamarindaBoundaryLayer />
          <MapClickHandler onSetPin={onSelectPoint} />
          <BoundsAdjuster coords={bounds} />
          {points.store && <Marker position={points.store} icon={PICKUP_ICON} title="A · Toko" />}
          {points.destination && <Marker position={points.destination} icon={DROPOFF_ICON} title="B · Pelanggan" />}
          {route?.geometry?.length > 1 && <Polyline positions={route.geometry} pathOptions={{ color: '#c2410c', dashArray: route.route_is_estimate ? '6 7' : undefined }} />}
        </MapContainer>
      </div>
      {point && <p className="text-xs text-stone-700" role="status">{point.address || 'Titik toko dipilih dari peta'}</p>}
    </section>
  );
}
