import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, Marker, Polyline, TileLayer } from 'react-leaflet';
import { AlertTriangle } from 'lucide-react';
import { useOrder } from '../order/OrderContext';
import { isCleaningServiceType } from '../order/constants';
import {
  BASECAMP_SAMARINDA,
  SAMARINDA_CENTER,
  isInsideSamarindaGeofence,
} from '../../utils/geo';
import { getRouteDetails } from '../../services/osrm.service';
import { reverseGeocode } from '../../services/geocoding.service';
import { DROPOFF_ICON, PICKUP_ICON } from './mapIcons';
import {
  BoundsAdjuster,
  MapClickHandler,
  MapFlyController,
  MapScrollZoomController,
  SamarindaBoundaryLayer,
} from './MapControllers';
import MapSearchBox from './MapSearchBox';
import AddressFieldsGrid from './AddressFieldsGrid';

export default function SamarindaMapPicker() {
  const { serviceType, locations, setLocations, setStep } = useOrder();
  const isCleaning = isCleaningServiceType(serviceType);
  const isTitipBeli = serviceType === 'titip_beli';

  const [activePinTarget, setActivePinTarget] = useState(isCleaning || isTitipBeli ? 'dropoff' : 'pickup');
  const [geofenceWarning, setGeofenceWarning] = useState(null);
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);
  const [isRouteFallback, setIsRouteFallback] = useState(false);
  const [flyCoords, setFlyCoords] = useState(null);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [showCtrlHint, setShowCtrlHint] = useState(false);
  const hintTimeoutRef = useRef(null);

  useEffect(() => {
    setActivePinTarget(isCleaning || isTitipBeli ? 'dropoff' : 'pickup');
  }, [isCleaning, isTitipBeli]);

  useEffect(() => () => {
    if (hintTimeoutRef.current) clearTimeout(hintTimeoutRef.current);
  }, []);

  const triggerCtrlHint = () => {
    setShowCtrlHint(true);
    if (hintTimeoutRef.current) clearTimeout(hintTimeoutRef.current);
    hintTimeoutRef.current = setTimeout(() => setShowCtrlHint(false), 1400);
  };

  const boundsCoords = useMemo(() => {
    if (!locations.pickupCoords || !locations.dropoffCoords) return [];
    return [
      [locations.pickupCoords.lat, locations.pickupCoords.lng],
      [locations.dropoffCoords.lat, locations.dropoffCoords.lng],
    ];
  }, [locations.pickupCoords, locations.dropoffCoords]);

  useEffect(() => {
    let cancelled = false;

    const calculate = async () => {
      if (!locations.pickupCoords || !locations.dropoffCoords) {
        setIsRouteFallback(false);
        setIsCalculatingRoute(false);
        return;
      }

      setIsCalculatingRoute(true);
      const res = await getRouteDetails(locations.pickupCoords, locations.dropoffCoords, serviceType);
      if (!cancelled) {
        setLocations((prev) => ({
          ...prev,
          distanceKm: res.distanceKm,
          durationMinutes: res.durationMinutes || 20,
          routeCoords: res.coordinates,
          routeIsFallback: res.isFallback,
        }));
        setIsRouteFallback(res.isFallback);
        setIsCalculatingRoute(false);
      }
    };

    calculate();
    return () => {
      cancelled = true;
    };
  }, [locations.pickupCoords, locations.dropoffCoords, setLocations, serviceType]);

  const handleSetPin = async (lat, lng, presetName = null) => {
    const check = isInsideSamarindaGeofence(lat, lng);
    if (!check.isInside) {
      setGeofenceWarning(
        'Titik berada di luar batas administratif 10 kecamatan Kota Samarinda. Silakan pilih titik di dalam area garis oranye.'
      );
      return;
    }
    setGeofenceWarning(null);

    const isPickup = activePinTarget === 'pickup' && !isCleaning;
    const coordsKey = isPickup ? 'pickupCoords' : 'dropoffCoords';
    const addressKey = isPickup ? 'pickupAddress' : 'dropoffAddress';
    const districtKey = isPickup ? 'pickupDistrict' : 'dropoffDistrict';

    setLocations((prev) => ({
      ...prev,
      [coordsKey]: { lat, lng },
      [districtKey]: check.district,
      [addressKey]: presetName || (isTitipBeli ? '' : prev[addressKey] || 'Mencari nama jalan...'),
      routeCoords: [],
      distanceKm: 0,
      routeIsFallback: false,
    }));

    if (isPickup) {
      setActivePinTarget('dropoff');
    }

    if (!presetName) {
      setIsGeocoding(true);
      const realAddress = await reverseGeocode(lat, lng);
      setIsGeocoding(false);
      if (realAddress) {
        setLocations((prev) => {
          if (isTitipBeli && (prev[coordsKey]?.lat !== lat || prev[coordsKey]?.lng !== lng || prev[addressKey])) {
            return prev;
          }
          return { ...prev, [addressKey]: realAddress };
        });
      }
    }
  };

  const handleSelectSearchOrPreset = (lat, lng, label) => {
    setFlyCoords({ lat, lng });
    handleSetPin(lat, lng, label);
  };

  const canProceed = Boolean(
    locations.dropoffCoords &&
      locations.dropoffAddress.trim().length >= 3 &&
      (isCleaning || isTitipBeli || locations.pickupCoords) &&
      (!isCleaning || locations.distanceKm > 0) &&
      (!isTitipBeli || !locations.pickupCoords || locations.distanceKm > 0)
  );

  return (
    <div className="space-y-4">
      <div className="text-left">
        <h2 className="text-xl sm:text-2xl font-extrabold text-charcoal-900 tracking-tight">
          Tentukan Lokasi di Peta Samarinda
        </h2>
        <p className="text-xs sm:text-sm text-stone-500 mt-1">
          {isCleaning
            ? 'Mitra berangkat dari Basecamp Sungai Kunjang. Cukup tandai lokasi pengerjaan (Pin B).'
            : isTitipBeli
              ? 'Tandai alamat tujuan. Titik toko boleh dilewati jika belum ditentukan.'
              : 'Pilih pin target lalu klik di dalam area 10 kecamatan Kota Samarinda.'}
        </p>
      </div>

      {!isCleaning ? (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActivePinTarget('pickup')}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition ${
              activePinTarget === 'pickup'
                ? 'bg-emerald-700 text-white border-emerald-800 shadow'
                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-white text-emerald-700 flex items-center justify-center text-[10px] font-black">
              A
            </span>
            <span>{isTitipBeli ? 'Titik Toko (opsional)' : 'Atur Titik Jemput'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActivePinTarget('dropoff')}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition ${
              activePinTarget === 'dropoff'
                ? 'bg-brand-600 text-white border-brand-700 shadow'
                : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-white text-brand-600 flex items-center justify-center text-[10px] font-black">
              B
            </span>
            <span>Atur Titik Tujuan</span>
          </button>
        </div>
      ) : (
        <div className="p-3 bg-brand-50/70 border border-brand-200 rounded-xl flex items-center gap-2.5 text-xs text-brand-950">
          <span className="w-5 h-5 rounded-full bg-brand-600 text-white flex items-center justify-center text-[11px] font-black shrink-0">
            B
          </span>
          <span>
            <strong>Basecamp Terkunci:</strong> Transport dihitung otomatis dari{' '}
            <strong>{BASECAMP_SAMARINDA.name}</strong> ke lokasi Anda (Pin B).
          </span>
        </div>
      )}

      <MapSearchBox
        isCleaningService={isCleaning}
        activePinTarget={activePinTarget}
        onSelectLocation={handleSelectSearchOrPreset}
        searchPlaceholder={isTitipBeli ? (activePinTarget === 'pickup' ? 'Cari lokasi toko' : 'Cari alamat tujuan') : undefined}
      />

      {isTitipBeli && locations.pickupCoords && (
        <button type="button" className="min-h-11 text-xs font-semibold text-brand-800 underline" onClick={() => {
          setLocations((prev) => ({ ...prev, pickupCoords: null, pickupAddress: '', pickupDistrict: null, distanceKm: 0, routeCoords: [] }));
          setActivePinTarget('dropoff');
        }}>
          Hapus titik toko
        </button>
      )}

      {geofenceWarning && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-800">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>{geofenceWarning}</span>
        </div>
      )}

      <div className="relative rounded-2xl overflow-hidden border border-stone-200 shadow-sm h-[320px] sm:h-[400px]">
        <div className="absolute top-3 left-3 z-[1000] bg-charcoal-900/90 text-white backdrop-blur px-3 py-1.5 rounded-xl shadow text-[11px] font-bold flex items-center gap-2 pointer-events-none">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              activePinTarget === 'pickup' && !isCleaning ? 'bg-emerald-400' : 'bg-brand-400'
            } animate-ping`}
          />
          <span>
            {activePinTarget === 'pickup' && !isCleaning
              ? (isTitipBeli ? 'Klik peta untuk Pin A (Toko)' : 'Klik peta untuk Pin A (Jemput)')
              : 'Klik peta untuk Pin B (Tujuan)'}
          </span>
        </div>

        <MapContainer
          center={[SAMARINDA_CENTER.lat, SAMARINDA_CENTER.lng]}
          zoom={12}
          scrollWheelZoom={false}
          className="w-full h-full pin-drop-mode"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <SamarindaBoundaryLayer />
          <MapClickHandler onSetPin={handleSetPin} />

          {locations.pickupCoords && (
            <Marker position={[locations.pickupCoords.lat, locations.pickupCoords.lng]} icon={PICKUP_ICON} />
          )}
          {locations.dropoffCoords && (
            <Marker position={[locations.dropoffCoords.lat, locations.dropoffCoords.lng]} icon={DROPOFF_ICON} />
          )}
          {locations.routeCoords.length > 0 && (
            <Polyline positions={locations.routeCoords} color="#2563EB" weight={5} opacity={0.8} />
          )}

          <BoundsAdjuster coords={boundsCoords} />
          <MapFlyController targetCoords={flyCoords} />
          <MapScrollZoomController onShowHint={triggerCtrlHint} />
        </MapContainer>

        {showCtrlHint && (
          <div className="absolute inset-0 z-[1002] bg-black/40 backdrop-blur-[2px] flex items-center justify-center pointer-events-none">
            <div className="bg-charcoal-900/95 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 border border-stone-700">
              <kbd className="bg-stone-700 px-2 py-0.5 rounded text-[11px] font-mono text-brand-400">Ctrl</kbd>
              <span>+ Scroll untuk zoom peta</span>
            </div>
          </div>
        )}

        <div className="absolute top-3 right-3 z-[1000] bg-white/95 backdrop-blur shadow-md border border-stone-200 rounded-xl px-3.5 py-2 text-xs flex items-center gap-3">
          <div>
            <span className="text-[10px] text-stone-400 block font-semibold uppercase">Jarak Rute</span>
            <span className="font-extrabold text-charcoal-900 text-sm">
              {isCalculatingRoute
                ? 'Menghitung...'
                : locations.pickupCoords && locations.dropoffCoords
                ? `${locations.distanceKm} km`
                : 'Pilih titik'}
            </span>
          </div>
          {isRouteFallback && (
            <span className="text-[10px] text-amber-700 font-semibold">Estimasi</span>
          )}
          <div className="w-px h-6 bg-stone-200" />
          <div>
            <span className="text-[10px] text-stone-400 block font-semibold uppercase">Cakupan</span>
            <span className="font-bold text-emerald-700">10 Kec. Samarinda</span>
          </div>
        </div>
      </div>

      <AddressFieldsGrid
        isCleaningService={isCleaning}
        isTitipBeli={isTitipBeli}
        locations={locations}
        isGeocoding={isGeocoding}
        onChangePickup={(value) =>
          setLocations((prev) => ({ ...prev, pickupAddress: value }))
        }
        onChangeDropoff={(value) =>
          setLocations((prev) => ({ ...prev, dropoffAddress: value }))
        }
      />

      <div className="pt-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setStep(1)}
          className="text-xs sm:text-sm font-semibold text-stone-600 hover:text-charcoal-900 bg-stone-100 hover:bg-stone-200 px-4 min-h-11 whitespace-nowrap rounded-xl transition"
        >
          &larr; Kembali
        </button>

        <button
          type="button"
          disabled={!canProceed}
          onClick={() => setStep(3)}
          className="inline-flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm px-5 min-h-11 rounded-xl shadow transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span>Lanjut</span>
          <span>&rarr;</span>
        </button>
      </div>
    </div>
  );
}
