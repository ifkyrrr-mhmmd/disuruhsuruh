import L from 'leaflet';

const createPinIcon = (bgColor, badgeText, size = 32) =>
  L.divIcon({
    className: 'custom-leaflet-marker',
    html: `<div style="background-color:${bgColor};color:#ffffff;width:${size}px;height:${size}px;border-radius:9999px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;border:2.5px solid #ffffff;box-shadow:0 4px 6px -1px rgba(0,0,0,0.3);">${badgeText}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });

export const PICKUP_ICON = createPinIcon('#047857', 'A');
export const MITRA_PICKUP_ICON = createPinIcon('#047857', 'A', 44);
export const DROPOFF_ICON = createPinIcon('#EA580C', 'B');
