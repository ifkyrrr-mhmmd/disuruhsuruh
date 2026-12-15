import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../lib/api';
import { BASECAMP_SAMARINDA } from '../../utils/geo';
import { useDebounce } from '../../hooks/useDebounce';
import {
  DEFAULT_SERVICE_DETAILS,
  isCleaningServiceType,
  normalizeServiceType,
  sanitizeServiceDetails,
  TITIP_BELI_INITIAL_DISTANCE_KM,
} from './constants';

const OrderContext = createContext(null);

export function OrderProvider({ children }) {
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState(1);
  const [serviceType, setServiceType] = useState(() =>
    normalizeServiceType(searchParams.get('service'))
  );

  const [locations, setLocations] = useState({
    pickupAddress: '',
    pickupCoords: null,
    pickupDistrict: null,
    dropoffAddress: '',
    dropoffCoords: null,
    dropoffDistrict: null,
    distanceKm: 0,
    durationMinutes: 20,
    routeCoords: [],
    routeIsFallback: false,
  });

  const [serviceDetails, setServiceDetails] = useState(DEFAULT_SERVICE_DETAILS);
  const wasCleaning = useRef(false);
  const estimateRequest = useRef(0);
  const [customerInfo, setCustomerInfo] = useState({
    customer_name: '',
    customer_phone: '',
    preferred_payment_method: 'COD',
  });

  const [pricing, setPricing] = useState({
    recommended_price: null,
    layer1_base_price: 0,
    layer1_breakdown: {},
    layer2_delta_rp: 0,
    layer2_share_pct: 0,
    architecture: '',
    requires_survey: false,
    warnings: [],
    disclaimer: '',
    is_fallback: false,
    loading: false,
    error: null,
  });

  useEffect(() => {
    const queryService = searchParams.get('service');
    if (queryService) {
      setServiceType(normalizeServiceType(queryService));
    }
  }, [searchParams]);

  useEffect(() => {
    const cleaning = isCleaningServiceType(serviceType);
    if (cleaning) {
      setLocations((prev) => prev.pickupCoords?.lat === BASECAMP_SAMARINDA.lat
        && prev.pickupCoords?.lng === BASECAMP_SAMARINDA.lng && prev.pickupAddress === BASECAMP_SAMARINDA.address ? prev : ({
        ...prev,
        pickupAddress: BASECAMP_SAMARINDA.address,
        pickupCoords: { lat: BASECAMP_SAMARINDA.lat, lng: BASECAMP_SAMARINDA.lng },
        pickupDistrict: BASECAMP_SAMARINDA.district,
        distanceKm: 0,
        routeCoords: [],
        routeIsFallback: false,
      }));
    } else if (wasCleaning.current) {
      setLocations((prev) => ({ ...prev, pickupAddress: '', pickupCoords: null, pickupDistrict: null, distanceKm: 0, routeCoords: [] }));
    }
    wasCleaning.current = cleaning;
  }, [serviceType]);

  const sanitizedDetails = useMemo(
    () => {
      const details = sanitizeServiceDetails(serviceType, serviceDetails);
      if (serviceType === 'cleaning_rumah') {
        delete details.worker_count;
        delete details.duration_hours;
      }
      return details;
    },
    [serviceType, serviceDetails]
  );

  // Delivery notes do not affect the fare. Keep them only on the submitted order.
  const estimateDetails = { ...sanitizedDetails };
  if (serviceType === 'antar_barang') {
    delete estimateDetails.item_notes;
    delete estimateDetails.stop_notes;
  }
  const estimateInput = JSON.stringify({
    service_type: serviceType,
    distance_km: serviceType === 'titip_beli' && !locations.pickupCoords
      ? TITIP_BELI_INITIAL_DISTANCE_KM
      : Number(locations.distanceKm) || 0,
    pickup_district: locations.pickupDistrict || 'Samarinda Kota',
    dropoff_district: locations.dropoffDistrict || 'Samarinda Kota',
    service_details: serviceType === 'titip_beli'
      ? { ...sanitizedDetails, shopping_location: sanitizedDetails.shopping_location ?? undefined }
      : estimateDetails,
  });
  const debouncedEstimateInput = useDebounce(estimateInput, 400);
  const [retryAt, setRetryAt] = useState(0);

  const refreshPricing = useCallback(async (serializedInput = debouncedEstimateInput) => {
    const request = ++estimateRequest.current;
    try {
      const payload = JSON.parse(serializedInput);
      if (isCleaningServiceType(payload.service_type) && !payload.distance_km) return;
      setPricing({ loading: true, error: null });
      const res = await api.post('/pricing/estimate', payload);
      if (request !== estimateRequest.current) return;
      const data = res.data?.data;
      if (data) {
        setPricing({
          ...data,
          loading: false,
          error: null,
        });
      }
    } catch (err) {
      if (request !== estimateRequest.current) return;
      if (err.status === 429 && err.retryAfter > 0) {
        const until = Date.now() + err.retryAfter * 1000;
        setRetryAt(until);
        const time = new Date(until).toLocaleTimeString('id-ID');
        setPricing({ loading: false, error: 'Batas estimasi tercapai. Kami coba lagi otomatis pukul ' + time + '.' });
      } else {
        setPricing({ loading: false, error: err.message || 'Gagal menghitung estimasi tarif.' });
      }
    }
  }, [debouncedEstimateInput]);

  useEffect(() => {
    if (step !== 3) return;
    if (retryAt) {
      const timer = setTimeout(() => setRetryAt(0), Math.max(0, retryAt - Date.now()));
      return () => clearTimeout(timer);
    }
    if (estimateInput !== debouncedEstimateInput) {
      setPricing({ loading: true, error: null });
      return;
    }
    refreshPricing(debouncedEstimateInput);
    return () => { estimateRequest.current += 1; };
  }, [step, retryAt, estimateInput, debouncedEstimateInput, refreshPricing]);

  const updateServiceDetail = useCallback((key, value) => {
    setServiceDetails((prev) => ({ ...prev, [key]: value }));
  }, []);

  const value = useMemo(
    () => ({
      step,
      setStep,
      serviceType,
      setServiceType,
      locations,
      setLocations,
      serviceDetails,
      setServiceDetails,
      updateServiceDetail,
      sanitizedDetails,
      customerInfo,
      setCustomerInfo,
      pricing,
      refreshPricing,
    }),
    [
      step,
      serviceType,
      locations,
      serviceDetails,
      updateServiceDetail,
      sanitizedDetails,
      customerInfo,
      pricing,
      refreshPricing,
    ]
  );

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
}

export function useOrder() {
  const ctx = useContext(OrderContext);
  if (!ctx) {
    throw new Error('useOrder harus digunakan di dalam OrderProvider.');
  }
  return ctx;
}
