import crypto from 'crypto';
import { query, pool } from '../db/connection.js';

const memoryDetails = new Map();

const memKey = (orderId, phase) => `${orderId}:${phase}`;

const exec = (dbClient, text, params) => (dbClient ? dbClient.query(text, params) : query(text, params));

export const upsertDetail = async ({ orderId, serviceType, phase = 'initial', details = {} }, dbClient = null) => {
  if (serviceType === 'layanan_lainnya') return null;

  const id = crypto.randomUUID();

  if (!pool) {
    const record = { id, order_id: orderId, phase, service_type: serviceType, ...details, created_at: new Date() };
    memoryDetails.set(memKey(orderId, phase), record);
    return record;
  }

  if (serviceType === 'antar_barang') {
    const vehicleType = details.vehicle_type === 'mobil' ? 'mobil' : 'motor';
    const stops = Math.min(3, Math.max(0, Number(details.additional_stops) || 0));
    const urgency = details.urgency_level === 'urgent' ? 'urgent' : 'normal';
    const condition = details.item_condition === 'heavy' ? 'heavy' : 'standard';
    const isNight = Boolean(details.is_night_order);

    const res = await exec(
      dbClient,
      `INSERT INTO order_deliveries (
         id, order_id, phase, vehicle_type, additional_stops, stop_notes,
         urgency_level, item_condition, is_night_order, item_notes
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (order_id, phase) DO UPDATE SET
         vehicle_type = EXCLUDED.vehicle_type,
         additional_stops = EXCLUDED.additional_stops,
         stop_notes = EXCLUDED.stop_notes,
         urgency_level = EXCLUDED.urgency_level,
         item_condition = EXCLUDED.item_condition,
         is_night_order = EXCLUDED.is_night_order,
         item_notes = EXCLUDED.item_notes
       RETURNING *`,
      [id, orderId, phase, vehicleType, stops, details.stop_notes || null, urgency, condition, isNight, details.item_notes || null]
    );
    return res.rows[0];
  }

  if (serviceType === 'titip_beli') {
    const itemCount = Math.max(1, Number(details.item_count) || 1);
    const storeCount = Math.max(1, Number(details.store_count) || 1);
    const diffItem = details.difficulty_item || 'sederhana';
    const diffLevel = storeCount > 1 || diffItem === 'sulit/khusus' ? 'kompleks' : (details.difficulty_level || 'sederhana');
    const estCost = Math.max(0, Number(details.estimated_items_cost) || 0);

    const res = await exec(
      dbClient,
      `INSERT INTO order_shoppings (
         id, order_id, phase, shopping_location, item_count, store_count,
         difficulty_item, difficulty_level, shopping_list, estimated_items_cost,
         shopping_lat, shopping_lng, shopping_address, route_distance_km, route_is_estimate
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       ON CONFLICT (order_id, phase) DO UPDATE SET
         shopping_location = EXCLUDED.shopping_location,
         item_count = EXCLUDED.item_count,
         store_count = EXCLUDED.store_count,
         difficulty_item = EXCLUDED.difficulty_item,
         difficulty_level = EXCLUDED.difficulty_level,
         shopping_list = EXCLUDED.shopping_list,
         estimated_items_cost = EXCLUDED.estimated_items_cost,
         shopping_lat = EXCLUDED.shopping_lat,
         shopping_lng = EXCLUDED.shopping_lng,
         shopping_address = EXCLUDED.shopping_address,
         route_distance_km = EXCLUDED.route_distance_km,
         route_is_estimate = EXCLUDED.route_is_estimate
       RETURNING *`,
      [
        id,
        orderId,
        phase,
        details.shopping_location || null,
        itemCount,
        storeCount,
        diffItem,
        diffLevel,
        details.shopping_list || '-',
        estCost,
        details.shopping_lat ?? null,
        details.shopping_lng ?? null,
        details.shopping_address ?? null,
        details.route_distance_km ?? null,
        details.route_is_estimate ?? null,
      ]
    );
    return res.rows[0];
  }

  if (serviceType === 'cleaning_rumah' || serviceType === 'bersih_rumah') {
    const dirt = ['light cleaning', 'general cleaning', 'heavy cleaning'].includes(details.dirt_level)
      ? details.dirt_level
      : 'general cleaning';
    const workers = Math.min(3, Math.max(1, Number(details.worker_count) || 1));
    const hours = Math.max(2.0, Number(details.duration_hours) || 2.0);

    const res = await exec(
      dbClient,
      `INSERT INTO order_house_cleanings (
         id, order_id, phase, dirt_level, worker_count, duration_hours,
         property_type, cleaner_gender_preference, cleaning_notes
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (order_id, phase) DO UPDATE SET
         dirt_level = EXCLUDED.dirt_level,
         worker_count = EXCLUDED.worker_count,
         duration_hours = EXCLUDED.duration_hours,
         property_type = EXCLUDED.property_type,
         cleaner_gender_preference = EXCLUDED.cleaner_gender_preference,
         cleaning_notes = EXCLUDED.cleaning_notes
       RETURNING *`,
      [
        id,
        orderId,
        phase,
        dirt,
        workers,
        hours,
        details.property_type || 'kos',
        details.cleaner_gender_preference || 'bebas',
        details.cleaning_notes || null,
      ]
    );
    return res.rows[0];
  }

  if (serviceType === 'cleaning_tandon') {
    const tankCount = Math.max(1, Number(details.tank_count) || 1);
    const res = await exec(
      dbClient,
      `INSERT INTO order_tank_cleanings (
         id, order_id, phase, tank_count, tank_capacity_label,
         tank_position, dirt_level, cleaning_notes
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (order_id, phase) DO UPDATE SET
         tank_count = EXCLUDED.tank_count,
         tank_capacity_label = EXCLUDED.tank_capacity_label,
         tank_position = EXCLUDED.tank_position,
         dirt_level = EXCLUDED.dirt_level,
         cleaning_notes = EXCLUDED.cleaning_notes
       RETURNING *`,
      [
        id,
        orderId,
        phase,
        tankCount,
        details.tank_capacity_label || '600-1000 L',
        details.tank_position || 'bawah',
        details.dirt_level || 'normal',
        details.cleaning_notes || null,
      ]
    );
    return res.rows[0];
  }

  return null;
};

export const findDetailsByOrderId = async ({ orderId, serviceType }) => {
  if (serviceType === 'layanan_lainnya') {
    return { initial: null, actual: null };
  }

  if (!pool) {
    return {
      initial: memoryDetails.get(memKey(orderId, 'initial')) || null,
      actual: memoryDetails.get(memKey(orderId, 'actual')) || null,
    };
  }

  const tableMap = {
    antar_barang: 'order_deliveries',
    titip_beli: 'order_shoppings',
    cleaning_rumah: 'order_house_cleanings',
    bersih_rumah: 'order_house_cleanings',
    cleaning_tandon: 'order_tank_cleanings',
  };
  const tableName = tableMap[serviceType];
  if (!tableName) return { initial: null, actual: null };

  const res = await query(`SELECT * FROM ${tableName} WHERE order_id = $1`, [orderId]);
  const initial = res.rows.find((r) => r.phase === 'initial') || null;
  const actual = res.rows.find((r) => r.phase === 'actual') || null;
  return { initial, actual };
};

export const clearMemoryOrderDetails = () => memoryDetails.clear();

export default { upsertDetail, findDetailsByOrderId, clearMemoryOrderDetails };
