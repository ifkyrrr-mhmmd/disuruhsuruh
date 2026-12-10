import React, { useMemo, useState } from 'react';
import { MapContainer, Marker, Polyline, TileLayer } from 'react-leaflet';
import { SAMARINDA_CENTER } from '../../utils/geo';
import MapSearchBox from '../map/MapSearchBox';
import { BoundsAdjuster, MapClickHandler, MapFlyController, SamarindaBoundaryLayer } from '../map/MapControllers';
import { DROPOFF_ICON, MITRA_PICKUP_ICON } from '../map/mapIcons';

export default function MitraShoppingMap({ order, point, route, required, onSelectPoint }) {
  const storeLat = point?.lat ?? order.pickup_lat;
  const storeLng = point?.lng ?? order.pickup_lng;
  const orderLat = order.dropoff_lat;
  const orderLng = order.dropoff_lng;
  const [flyCoords, setFlyCoords] = useState(null);
  const points = useMemo(() => ({
    store: storeLat != null && storeLng != null ? [Number(storeLat), Number(storeLng)] : null,
    destination: orderLat != null && orderLng != null ? [Number(orderLat), Number(orderLng)] : null,
  }), [storeLat, storeLng, orderLat, orderLng]);
  const bounds = useMemo(() => {
    if (order.pickup_lat == null || order.pickup_lng == null || orderLat == null || orderLng == null) return [];
    return [[Number(order.pickup_lat), Number(order.pickup_lng)], [Number(orderLat), Number(orderLng)]];
  }, [order.pickup_lat, order.pickup_lng, orderLat, orderLng]);

  return (
    <section className="space-y-2" aria-labelledby="mitra-shopping-title">
      <h3 id="mitra-shopping-title" className="text-sm font-bold text-stone-900">Titik toko aktual</h3>
      <p className="text-xs text-stone-600">
        {required ? 'Pilih titik toko untuk menghitung tarif.' : 'Jika toko berubah, pilih titik baru.'} Cari toko, ketuk peta, atau geser pin A. Pin B adalah tujuan pelanggan.
      </p>
      <MapSearchBox
        searchPlaceholder="Cari titik toko aktual"
        isResolvingAddress={Boolean(point && !point.address)}
        selectedAddress={point ? point.address : order.pickup_address || ''}
        selectionKey={point ? `${point.lat},${point.lng}` : null}
        showPresets={false}
        onSelectLocation={(lat, lng, name) => {
          if (onSelectPoint(lat, lng, name)) setFlyCoords({ lat, lng });
        }}
      />
      <div className="isolate h-64 overflow-hidden rounded-xl border border-stone-200 sm:h-72">
        <MapContainer center={points.destination || [SAMARINDA_CENTER.lat, SAMARINDA_CENTER.lng]} zoom={13} scrollWheelZoom={false} className="h-full w-full" aria-label="Peta lokasi toko dan pelanggan">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <SamarindaBoundaryLayer />
          <MapClickHandler onSetPin={onSelectPoint} />
          <BoundsAdjuster coords={bounds} />
          <MapFlyController targetCoords={flyCoords} />
          {points.store && <Marker position={points.store} icon={MITRA_PICKUP_ICON} title="A · Toko (bisa digeser)" draggable
            eventHandlers={{ dragend: ({ target }) => {
              const { lat, lng } = target.getLatLng();
              if (!onSelectPoint(lat, lng)) target.setLatLng(points.store);
            } }}
          />}
          {points.destination && <Marker position={points.destination} icon={DROPOFF_ICON} title="B · Pelanggan" />}
          {route?.geometry?.length > 1 && <Polyline positions={route.geometry} pathOptions={{ color: '#c2410c', dashArray: route.route_is_estimate ? '6 7' : undefined }} />}
        </MapContainer>
      </div>
      {point && <p className="sr-only" role="status">{point.address || 'Mencari alamat pin'}</p>}
    </section>
  );
}
