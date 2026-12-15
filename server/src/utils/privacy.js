// Remove common contact details before forwarding free text to external services.
export const redactContacts = (value) => String(value ?? '')
  .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[email]')
  .replace(/(?<!\d)(?:\+?62|0)[\s.-]?8(?:[\s.-]?\d){8,12}(?!\d)/g, '[telepon]')
  .replace(/\b\d{16}\b/g, '[nomor]')
  .replace(/\bds_[a-z0-9]{8,}\b/gi, '[resi]');

const publicFields = new Set([
  'vehicle_type', 'additional_stops', 'urgency_level', 'item_condition', 'needs_helper',
  'shopping_location', 'shopping_address', 'shopping_list', 'route_distance_km', 'route_is_estimate',
  'item_count', 'store_count', 'difficulty_item', 'dirt_level', 'worker_count', 'duration_hours',
  'property_type', 'tank_count', 'tank_capacity_label', 'tank_position',
]);

export const publicDetails = (row) => {
  if (!row) return null;
  return Object.fromEntries(Object.entries(row)
    .filter(([field]) => publicFields.has(field))
    .map(([key, value]) => [key, typeof value === 'string' ? redactContacts(value) : value]));
};
