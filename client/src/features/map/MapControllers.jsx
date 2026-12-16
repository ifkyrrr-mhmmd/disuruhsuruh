import 'leaflet/dist/leaflet.css';
import React, { useEffect } from 'react';
import { GeoJSON, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { SAMARINDA_GEOJSON } from '../../utils/geo';

export function MapClickHandler({ onSetPin }) {
  useMapEvents({
    click(event) {
      const { lat, lng } = event.latlng;
      onSetPin(lat, lng);
    },
  });
  return null;
}

export function BoundsAdjuster({ coords }) {
  const map = useMap();

  useEffect(() => {
    if (
      Array.isArray(coords) &&
      coords.length >= 2 &&
      coords.every((pt) => Array.isArray(pt) && Number.isFinite(pt[0]) && Number.isFinite(pt[1]))
    ) {
      map.fitBounds(L.latLngBounds(coords), { padding: [50, 50], maxZoom: 15 });
    }
  }, [coords, map]);

  return null;
}

export function MapFlyController({ targetCoords }) {
  const map = useMap();

  useEffect(() => {
    if (targetCoords && Number.isFinite(targetCoords.lat) && Number.isFinite(targetCoords.lng)) {
      map.flyTo([targetCoords.lat, targetCoords.lng], 15, { duration: 0.9 });
    }
  }, [targetCoords, map]);

  return null;
}

export function MapScrollZoomController({ onShowHint }) {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    const handleWheel = (event) => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const delta = event.deltaY < 0 ? 1 : -1;
        map.setZoom(map.getZoom() + delta);
      } else {
        onShowHint();
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [map, onShowHint]);

  return null;
}

const DISTRICT_STYLE = {
  color: '#EA580C',
  weight: 1.5,
  opacity: 0.55,
  fillColor: '#FB923C',
  fillOpacity: 0.06,
  interactive: false,
};

export function SamarindaBoundaryLayer() {
  return <GeoJSON data={SAMARINDA_GEOJSON} style={() => DISTRICT_STYLE} />;
}
