import { Droplets, Package, ShoppingBag, Sparkles } from 'lucide-react';

export const CUSTOMER_SERVICES = [
  {
    id: 'antar_barang',
    title: 'Antar Barang / Kurir Instan',
    description: 'Kirim paket, dokumen, makanan (Motor), atau barang besar / pindahan (Mobil Pickup).',
    baseFare: 15000,
    badge: 'Motor Rp15rb / Pickup Rp175rb',
    icon: Package,
  },
  {
    id: 'titip_beli',
    title: 'Titip Beli / Jastip Belanja',
    description: 'Belanja di Pasar Segiri, Pasar Pagi, swalayan, apotek, atau toko bangunan Samarinda.',
    baseFare: 20000,
    badge: 'Ongkir + Fee Jasa mulai Rp5rb',
    icon: ShoppingBag,
  },
  {
    id: 'cleaning_rumah',
    title: 'Cleaning Rumah & Kos',
    description: 'Light, General, atau Heavy cleaning (min. 2 jam, alat standar dari tim kami).',
    baseFare: 140000,
    badge: 'Mulai Rp60rb/orang/jam + transport',
    icon: Sparkles,
  },
  {
    id: 'cleaning_tandon',
    title: 'Cleaning Tandon / Toren',
    description: 'Kuras, sedot endapan, deep scrub, dan bilas tandon kapasitas 250 L s/d >3.000 L.',
    baseFare: 170000,
    badge: 'Mulai Rp150rb/unit + transport',
    icon: Droplets,
  },
];

export const SHOPPING_LOCATIONS = [
  'Alfamidi',
  'Apotek',
  'Indomaret',
  'Mall Lembuswana',
  'Pasar Pagi',
  'Pasar Segiri',
  'Supermarket Hypermart',
  'Toko Bangunan Samarinda',
  'Toko Perlengkapan Rumah',
];

export const HOUSE_CLEANING_LEVELS = [
  {
    id: 'light cleaning',
    label: 'Light Cleaning',
    rateLabel: 'Rp60.000/org/jam',
    desc: 'Sapu, vacuum, pel, lap debu ringan, rapikan kamar atau ruangan.',
  },
  {
    id: 'general cleaning',
    label: 'General Cleaning',
    rateLabel: 'Rp75.000/org/jam',
    desc: 'Detail lebih menyeluruh: WC, dapur, kaca terjangkau, noda ringan.',
  },
  {
    id: 'heavy cleaning',
    label: 'Heavy Cleaning',
    rateLabel: 'Mulai Rp90.000/org/jam',
    desc: 'Kerak membandel, lumut, minyak berat, atau kondisi pasca pindahan.',
  },
];

export const TANK_CAPACITIES = [
  { id: '250-500 L', label: '250-500 L', priceLabel: 'Rp150.000' },
  { id: '600-1000 L', label: '600-1.000 L', priceLabel: 'Rp200.000' },
  { id: '1100-1500 L', label: '1.100-1.500 L', priceLabel: 'Rp250.000' },
  { id: '1600-2000 L', label: '1.600-2.000 L', priceLabel: 'Rp300.000' },
  { id: '2100-3000 L', label: '2.100-3.000 L', priceLabel: 'Rp400.000' },
  { id: '>3000 L', label: '>3.000 L', priceLabel: 'Perlu survei' },
];

export const TANK_DIRT_LEVELS = [
  { id: 'normal', label: 'Normal', extra: 'Harga standar', desc: 'Endapan ringan, lendir tipis.' },
  { id: 'kotor_berat', label: 'Kotor Berat', extra: '+Rp50.000–Rp100.000 per unit', desc: 'Lumut tebal, endapan atau bau menyengat.' },
  { id: 'ekstrem', label: 'Ekstrem', extra: 'Perlu survei', desc: 'Lumpur sangat tebal atau kontaminasi berat.' },
];

export const PAYMENT_STATUS_LABELS = {
  UNPAID: 'Belum dibayar',
  PAID: 'Lunas',
  EXPIRED: 'Kedaluwarsa',
  REFUNDED: 'Dana dikembalikan',
};

export const isCleaningServiceType = (serviceType) =>
  serviceType === 'cleaning_rumah' || serviceType === 'cleaning_tandon' || serviceType === 'bersih_rumah';

export const normalizeServiceType = (rawType) => {
  if (rawType === 'bersih_rumah') return 'cleaning_rumah';
  if (CUSTOMER_SERVICES.some((svc) => svc.id === rawType)) return rawType;
  return 'antar_barang';
};

export const TITIP_BELI_INITIAL_DISTANCE_KM = 3;
export const TITIP_BELI_MAX_STORES = 5;

export const DEFAULT_SERVICE_DETAILS = {
  // Antar Barang
  vehicle_type: 'motor',
  additional_stops: 0,
  stop_notes: '',
  urgency_level: 'normal',
  item_condition: 'standard',
  item_notes: '',
  // Titip Beli
  shopping_location: null,
  item_count: 1,
  store_count: 1,
  difficulty_item: 'sederhana',
  shopping_list: '',
  shopping_items: [],
  estimated_items_cost: 0,
  // Cleaning Rumah
  dirt_level: 'general cleaning',
  worker_count: 1,
  duration_hours: 2,
  property_type: 'kos',
  cleaner_gender_preference: 'bebas',
  cleaning_notes: '',
  // Cleaning Tandon
  tank_count: 1,
  tank_capacity_label: '600-1000 L',
  tank_position: 'bawah',
  tank_dirt_level: 'normal',
};

export const sanitizeServiceDetails = (serviceType, raw) => {
  if (serviceType === 'antar_barang') {
    return {
      vehicle_type: raw.vehicle_type === 'mobil' ? 'mobil' : 'motor',
      additional_stops: Math.min(3, Math.max(0, Number(raw.additional_stops) || 0)),
      stop_notes: String(raw.stop_notes || '').trim(),
      urgency_level: raw.urgency_level === 'urgent' ? 'urgent' : 'normal',
      item_condition: raw.item_condition === 'heavy' ? 'heavy' : 'standard',
      item_notes: String(raw.item_notes || '').trim(),
    };
  }

  if (serviceType === 'titip_beli') {
    const storeCount = Math.min(TITIP_BELI_MAX_STORES, Math.max(1, Math.trunc(Number(raw.store_count) || 1)));
    const difficultyItem = raw.difficulty_item || 'sederhana';
    return {
      shopping_location: SHOPPING_LOCATIONS.includes(raw.shopping_location)
        ? raw.shopping_location
        : null,
      item_count: Math.min(100, Math.max(1, Math.trunc(Number(raw.item_count) || 1))),
      store_count: storeCount,
      difficulty_item: difficultyItem,
      difficulty_level: storeCount > 1 || difficultyItem === 'sulit/khusus' ? 'kompleks' : 'sederhana',
      shopping_list: String(raw.shopping_list || '').trim(),
      estimated_items_cost: Math.max(0, Number(raw.estimated_items_cost) || 0),
    };
  }

  if (serviceType === 'cleaning_rumah') {
    return {
      dirt_level: ['light cleaning', 'general cleaning', 'heavy cleaning'].includes(raw.dirt_level)
        ? raw.dirt_level
        : 'general cleaning',
      worker_count: Math.min(3, Math.max(1, Number(raw.worker_count) || 1)),
      duration_hours: Math.min(12, Math.max(2, Number(raw.duration_hours) || 2)),
      property_type: raw.property_type || 'kos',
      cleaner_gender_preference: raw.cleaner_gender_preference || 'bebas',
      cleaning_notes: String(raw.cleaning_notes || '').trim(),
    };
  }

  if (serviceType === 'cleaning_tandon') {
    return {
      tank_count: Math.min(10, Math.max(1, Number(raw.tank_count) || 1)),
      tank_capacity_label: raw.tank_capacity_label || '600-1000 L',
      tank_position: raw.tank_position || 'bawah',
      dirt_level: ['normal', 'kotor_berat', 'ekstrem'].includes(raw.tank_dirt_level)
        ? raw.tank_dirt_level
        : 'normal',
      cleaning_notes: String(raw.cleaning_notes || '').trim(),
    };
  }

  return {};
};
