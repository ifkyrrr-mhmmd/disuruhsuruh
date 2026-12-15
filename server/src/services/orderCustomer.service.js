import { publicDetails, redactContacts } from '../utils/privacy.js';
import { customAlphabet } from 'nanoid';
import orderV2Repo from '../repositories/orderV2.repository.js';
import orderDetailRepo from '../repositories/orderDetail.repository.js';
import { findReview } from '../repositories/orderReview.repository.js';
import paymentRepo from '../repositories/payment.repository.js';
import { predictServicePrice } from './aePricing.service.js';
import { customerCleaningPlan, cleaningRequiresSurvey, isCleaningService, SAMARINDA_SHOPPING_LOCATIONS, TITIP_BELI_INITIAL_DISTANCE_KM } from './sopPricing.service.js';
import { fetchRouteGeometry } from './route.service.js';
import { generateDynamicQRIS } from '../adapters/midtrans.adapter.js';
import {
  BASECAMP_SAMARINDA,
  SAMARINDA_DISTRICTS,
  isInsideSamarindaGeofence,
} from '../utils/geo.js';
import { maskPhone, maskName } from '../utils/masking.js';
import { ConflictError, InvariantError, NotFoundError } from '../exceptions/index.js';

const generateNanoId = customAlphabet('1234567890abcdefghijklmnopqrstuvwxyz', 12);

const PRICE_DISCLAIMER =
  'Tarif ini adalah estimasi awal dan dapat berubah sewaktu-waktu menyesuaikan kondisi aktual di lapangan atas persetujuan Admin.';

const publicPayment = (payment, showQr = false) => payment && ({
  method: payment.method,
  status: payment.status,
  amount: Number(payment.amount),
  qris_qr_url: showQr && payment.status === 'UNPAID' ? payment.qris_qr_url : null,
  expires_at: payment.expires_at || null,
  paid_at: payment.paid_at || null,
});

export const getCatalogMetadata = async () => {
  const services = await orderV2Repo.listActiveServices();
  return {
    services,
    districts: SAMARINDA_DISTRICTS,
    shopping_locations: SAMARINDA_SHOPPING_LOCATIONS,
    basecamp: BASECAMP_SAMARINDA,
  };
};

export const calculateValidatedRoute = async ({ pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, service_type }) => {
  if (service_type === 'titip_beli' && ((pickup_lat == null) !== (pickup_lng == null))) {
    throw new InvariantError('Koordinat titik belanja harus diisi lengkap.');
  }
  const dropoffCheck = isInsideSamarindaGeofence(dropoff_lat, dropoff_lng);
  if (!dropoffCheck.isInside) {
    throw new InvariantError('Titik tujuan berada di luar wilayah administratif Kota Samarinda.', 'OUT_OF_COVERAGE');
  }

  let effectivePickupLat = pickup_lat;
  let effectivePickupLng = pickup_lng;
  let pickupDistrict = null;

  if (isCleaningService(service_type)) {
    effectivePickupLat = BASECAMP_SAMARINDA.lat;
    effectivePickupLng = BASECAMP_SAMARINDA.lng;
    pickupDistrict = BASECAMP_SAMARINDA.district;
  } else if (effectivePickupLat !== undefined && effectivePickupLng !== undefined && effectivePickupLat !== null) {
    const pickupCheck = isInsideSamarindaGeofence(effectivePickupLat, effectivePickupLng);
    if (!pickupCheck.isInside) {
      throw new InvariantError('Titik penjemputan berada di luar wilayah administratif Kota Samarinda.', 'OUT_OF_COVERAGE');
    }
    pickupDistrict = pickupCheck.district;
  }

  let distanceKm = 0;
  let durationMinutes = 20;
  let geometry = null;
  let isFallback = false;

  if (effectivePickupLat !== undefined && effectivePickupLng !== undefined && effectivePickupLat !== null) {
    const route = await fetchRouteGeometry(
      { lat: Number(effectivePickupLat), lng: Number(effectivePickupLng) },
      { lat: Number(dropoff_lat), lng: Number(dropoff_lng) }
    );
    distanceKm = Math.round((Number(route.distanceKm) || 0) * 10) / 10;
    durationMinutes = Math.max(10, Math.round(Number(route.durationMinutes) || 20));
    geometry = route.coordinates || null;
    isFallback = route.isFallback;
  } else if (service_type === 'titip_beli') {
    distanceKm = TITIP_BELI_INITIAL_DISTANCE_KM;
    isFallback = true;
  }

  return {
    distance_km: distanceKm,
    duration_minutes: durationMinutes,
    pickup_district: pickupDistrict,
    dropoff_district: dropoffCheck.district,
    geometry,
    is_fallback: isFallback,
  };
};

export const estimateServicePrice = async ({
  service_type,
  distance_km,
  pickup_district,
  dropoff_district,
  service_details = {},
}) => {
  const prediction = await predictServicePrice({
    service_type,
    distance_km,
    pickup_district,
    dropoff_district,
    service_details: service_type === 'cleaning_rumah' ? customerCleaningPlan(service_details) : service_details,
    stage: 'estimate_preview',
  });

  return {
    ...prediction,
    currency: 'IDR',
    disclaimer: PRICE_DISCLAIMER,
  };
};

export const createCustomerOrder = async (payload) => {
  const {
    service_type,
    customer_name,
    customer_phone,
    pickup_address,
    dropoff_address,
    pickup_lat,
    pickup_lng,
    dropoff_lat,
    dropoff_lng,
    preferred_payment_method = 'COD',
    service_details: submittedDetails = {},
    shopping_items,
  } = payload;

  let service_details = service_type === 'cleaning_rumah' ? customerCleaningPlan(submittedDetails) : submittedDetails;
  if (service_type === 'titip_beli' && shopping_items) {
    const shoppingList = shopping_items.join('\n');
    if (shopping_items.length !== submittedDetails.item_count) {
      throw new InvariantError('Jumlah barang harus sama dengan jumlah kolom barang yang diisi.');
    }
    if (shoppingList.length > 2000) {
      throw new InvariantError('Daftar belanja maksimal 2.000 karakter.');
    }
    service_details = { ...submittedDetails, shopping_list: shoppingList };
  }

  const routeInfo = await calculateValidatedRoute({
    pickup_lat,
    pickup_lng,
    dropoff_lat,
    dropoff_lng,
    service_type,
  });

  const serviceRecord = await orderV2Repo.findServiceByCode(service_type);
  const prediction = await predictServicePrice({
    service_type,
    distance_km: routeInfo.distance_km,
    pickup_district: routeInfo.pickup_district,
    dropoff_district: routeInfo.dropoff_district,
    service_details,
    stage: 'initial',
  });

  const nanoId = `ds_${generateNanoId()}`;
  const method = preferred_payment_method === 'QRIS_DIGITAL' ? 'QRIS_DIGITAL' : 'COD';
  const effectivePickupAddress = isCleaningService(service_type)
    ? BASECAMP_SAMARINDA.address
    : (pickup_address || null);
  const effectivePickupLat = isCleaningService(service_type) ? BASECAMP_SAMARINDA.lat : (pickup_lat ?? null);
  const effectivePickupLng = isCleaningService(service_type) ? BASECAMP_SAMARINDA.lng : (pickup_lng ?? null);

  const created = await orderV2Repo.withTransaction(async (client) => {
    const order = await orderV2Repo.insertOrderV2(
      {
        nano_id: nanoId,
        service_type,
        service_id: serviceRecord?.id || null,
        customer_name: customer_name.trim(),
        customer_phone: customer_phone.trim(),
        pickup_address: effectivePickupAddress,
        dropoff_address: dropoff_address.trim(),
        pickup_district: routeInfo.pickup_district,
        dropoff_district: routeInfo.dropoff_district,
        pickup_lat: effectivePickupLat,
        pickup_lng: effectivePickupLng,
        dropoff_lat,
        dropoff_lng,
        distance_km: routeInfo.distance_km,
        dynamic_payload: prediction.helper_fee ? { ...service_details, included_helper_fee: prediction.helper_fee } : service_details,
        initial_estimated_price: prediction.recommended_price ?? 0,
        final_price: prediction.recommended_price ?? 0,
        items_reimbursement_amount: 0,
        predicted_duration_minutes: routeInfo.duration_minutes,
        payment_method: method,
        payment_status: 'UNPAID',
        status: 'PENDING_REVIEW',
      },
      client
    );

    await orderDetailRepo.upsertDetail(
      { orderId: order.id, serviceType: service_type, phase: 'initial', details: service_details },
      client
    );

    const payment = prediction.requires_survey ? null : await paymentRepo.createPayment(
      {
        orderId: order.id,
        method,
        status: 'UNPAID',
        amount: prediction.recommended_price,
      },
      client
    );

    return { order, payment };
  });

  return {
    id: created.order.id,
    nano_id: created.order.nano_id,
    status: created.order.status,
    service_type: created.order.service_type,
    pickup_district: created.order.pickup_district,
    dropoff_district: created.order.dropoff_district,
    distance_km: Number(created.order.distance_km),
    initial_estimated_price: prediction.requires_survey ? null : Number(created.order.initial_estimated_price),
    prediction,
    payment: publicPayment(created.payment),
    tracking_url: `/track/${created.order.nano_id}`,
    disclaimer: PRICE_DISCLAIMER,
  };
};

export const getPublicTracking = async (nanoId) => {
  const order = await orderV2Repo.findOrderByNanoId(nanoId);
  if (!order) {
    throw new NotFoundError(`Pesanan dengan resi ${nanoId} tidak ditemukan.`);
  }

  const [details, payment, review] = await Promise.all([
    orderDetailRepo.findDetailsByOrderId({ orderId: order.id, serviceType: order.service_type }),
    paymentRepo.findLatestByOrderId(order.id),
    order.status === 'COMPLETED' ? findReview(order.id) : null,
  ]);

  const initialPrice = Number(order.initial_estimated_price) || 0;
  const finalPrice = Number(order.final_price) || initialPrice;
  const reimbursement = Number(order.items_reimbursement_amount) || 0;
  const totalPayable = finalPrice + reimbursement;
  const surveyPending = isCleaningService(order.service_type)
    && ['PENDING_REVIEW', 'CONFIRMED', 'MITRA_ASSIGNED', 'IN_PROGRESS', 'AWAITING_FINAL_PRICE'].includes(order.status)
    && (initialPrice === 0 || cleaningRequiresSurvey({ ...order, service_details: details?.actual || details?.initial || order.dynamic_payload }));

  return {
    nano_id: order.nano_id,
    service_type: order.service_type,
    status: order.status,
    customer_name_masked: maskName(order.customer_name),
    customer_phone_masked: maskPhone(order.customer_phone),
    pickup_address: order.pickup_address ? redactContacts(order.pickup_address) : null,
    dropoff_address: order.dropoff_address ? redactContacts(order.dropoff_address) : null,
    pickup_district: order.pickup_district,
    dropoff_district: order.dropoff_district,
    distance_km: Number(order.distance_km) || 0,
    predicted_duration_minutes: order.predicted_duration_minutes,
    member_names: order.member_names || [],
    mitra_name: order.mitra_user_name || order.assigned_mitra_name || null,
    rating: review?.rating ?? null,
    pricing: {
      initial_estimated_price: isCleaningService(order.service_type) && initialPrice === 0 ? null : initialPrice,
      mitra_predicted_price: order.mitra_predicted_price !== null && order.mitra_predicted_price !== undefined
        ? Number(order.mitra_predicted_price)
        : null,
      final_price: surveyPending ? null : finalPrice,
      items_reimbursement_amount: reimbursement,
      total_payable: surveyPending ? null : totalPayable,
      has_price_change: !surveyPending && (finalPrice !== initialPrice || reimbursement > 0),
      survey_pending: surveyPending,
      mitra_adjustment_notes: order.mitra_adjustment_notes ? redactContacts(order.mitra_adjustment_notes) : null,
      price_override_reason: order.price_override_reason ? redactContacts(order.price_override_reason) : null,
    },
    details: { initial: publicDetails(details.initial), actual: publicDetails(details.actual) },
    payment: surveyPending ? null : publicPayment(payment || {
      method: order.payment_method,
      status: order.payment_status,
      amount: totalPayable,
      qris_qr_url: order.qris_qr_url,
      expires_at: order.payment_expiry_at,
    }, order.status === 'AWAITING_PAYMENT'),
    can_cancel: order.status === 'PENDING_REVIEW',
    can_switch_payment: order.status === 'AWAITING_PAYMENT' && (payment ? payment.status === 'UNPAID' : order.payment_status === 'UNPAID'),
    created_at: order.created_at,
    updated_at: order.updated_at,
  };
};

export const cancelByCustomer = async ({ nanoId, expectedStatus = 'PENDING_REVIEW' }) => {
  const order = await orderV2Repo.findOrderByNanoId(nanoId);
  if (!order) {
    throw new NotFoundError(`Pesanan dengan resi ${nanoId} tidak ditemukan.`);
  }
  if (order.status !== 'PENDING_REVIEW' || order.status !== expectedStatus) {
    throw new ConflictError('Pesanan hanya dapat dibatalkan selama masih menunggu konfirmasi Admin.');
  }

  const updated = await orderV2Repo.atomicUpdateOrder({
    id: order.id,
    expectedStatus: 'PENDING_REVIEW',
    updateFields: { status: 'CANCELLED_BY_USER' },
  });
  if (!updated) {
    throw new ConflictError('Status pesanan sudah berubah. Muat ulang halaman.');
  }
  return { nano_id: updated.nano_id, status: updated.status };
};

export const switchPaymentMethodByCustomer = async ({ nanoId, paymentMethod, expectedStatus = 'AWAITING_PAYMENT' }) => {
  const order = await orderV2Repo.findOrderByNanoId(nanoId);
  if (!order) {
    throw new NotFoundError(`Pesanan dengan resi ${nanoId} tidak ditemukan.`);
  }
  if (order.status !== 'AWAITING_PAYMENT' || order.status !== expectedStatus) {
    throw new ConflictError('Metode pembayaran hanya dapat diganti saat tagihan final sudah terbit (AWAITING_PAYMENT).');
  }

  const latestPayment = await paymentRepo.findLatestByOrderId(order.id);
  if (latestPayment && latestPayment.status === 'PAID') {
    throw new ConflictError('Pembayaran sudah lunas dan tidak dapat diubah.');
  }

  const totalPayable = (Number(order.final_price) || 0) + (Number(order.items_reimbursement_amount) || 0);
  let qrisData = null;

  if (paymentMethod === 'QRIS_DIGITAL') {
    qrisData = await generateDynamicQRIS({
      ...order,
      final_price: totalPayable,
    });
  }

  const payment = await orderV2Repo.withTransaction(async (client) => {
    const updated = await orderV2Repo.atomicUpdateOrder(
      {
        id: order.id,
        expectedStatus: 'AWAITING_PAYMENT',
        updateFields: {
          payment_method: paymentMethod,
          qris_qr_url: qrisData?.qris_qr_url || null,
          payment_expiry_at: qrisData?.payment_expiry_at || null,
          payment_transaction_id: qrisData?.transaction_id || null,
        },
      },
      client
    );

    if (!updated) throw new ConflictError('Tagihan telah berubah. Muat ulang halaman.');
    await paymentRepo.expireUnpaidPayments(order.id, client);
    const createdPayment = await paymentRepo.createPayment(
      {
        orderId: order.id,
        method: paymentMethod,
        status: 'UNPAID',
        amount: totalPayable,
        qrisQrUrl: qrisData?.qris_qr_url || null,
        midtransTransactionId: qrisData?.transaction_id || null,
        expiresAt: qrisData?.payment_expiry_at || null,
      },
      client
    );

    return createdPayment;
  });

  return {
    nano_id: order.nano_id,
    payment: publicPayment(payment, true),
  };
};

export default {
  getCatalogMetadata,
  calculateValidatedRoute,
  estimateServicePrice,
  createCustomerOrder,
  getPublicTracking,
  cancelByCustomer,
  switchPaymentMethodByCustomer,
};
