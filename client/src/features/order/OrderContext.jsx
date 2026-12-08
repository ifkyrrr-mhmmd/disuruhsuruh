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
} from './constants';

const OrderContext = createContext(null);

export function OrderProvider({ children }) {
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState(1);
  const [serviceType, setServiceType] = useState(() =>
    normalizeServiceType(searchParams.get('service'))
  );
  const previousService = useRef(serviceType);
  const [estimateAttempt, setEstimateAttempt] = useState(0);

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
    const wasCleaning = isCleaningServiceType(previousService.current);
    const isCleaning = isCleaningServiceType(serviceType);
    previousService.current = serviceType;
    if (!isCleaning && !wasCleaning) return;
    setLocations((prev) => ({
      ...prev,
      pickupAddress: isCleaning ? BASECAMP_SAMARINDA.address : '',
      pickupCoords: isCleaning ? { lat: BASECAMP_SAMARINDA.lat, lng: BASECAMP_SAMARINDA.lng } : null,
      pickupDistrict: isCleaning ? BASECAMP_SAMARINDA.district : null,
      distanceKm: 0,
      routeCoords: [],
      routeIsFallback: false,
    }));
  }, [serviceType]);

  const sanitizedDetails = useMemo(
    () => sanitizeServiceDetails(serviceType, serviceDetails),
    [serviceType, serviceDetails]
  );

  const estimateInput = JSON.stringify({
    service_type: serviceType,
    distance_km: Number(locations.distanceKm) || 0,
    pickup_district: locations.pickupDistrict || 'Samarinda Kota',
    dropoff_district: locations.dropoffDistrict || 'Samarinda Kota',
    service_details: sanitizedDetails,
  });
  const debouncedEstimateInput = useDebounce(estimateInput, 350);
  const refreshPricing = useCallback(() => setEstimateAttempt((attempt) => attempt + 1), []);

  useEffect(() => {
    if (step !== 3 || estimateInput !== debouncedEstimateInput) return;
    const controller = new AbortController();
    const request = JSON.parse(debouncedEstimateInput);
    setPricing({ input: estimateInput, loading: true, error: null });
    api.post('/pricing/estimate', request, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (data?.data?.recommended_price == null) throw new Error('Perkiraan biaya belum tersedia.');
        setPricing({ ...data.data, input: estimateInput, loading: false, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setPricing({ input: estimateInput, loading: false, error: error.message || 'Gagal menghitung perkiraan biaya.' });
        }
      });
    return () => controller.abort();
  }, [step, estimateInput, debouncedEstimateInput, estimateAttempt]);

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
      pricing: pricing.input === estimateInput ? pricing : { loading: true, error: null },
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
      estimateInput,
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
