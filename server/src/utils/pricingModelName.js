export function pricingModelName(value, fallback) {
  if (typeof value !== 'string') return fallback;
  return value.trim().replace(/[-_ ]v\d+(?:\.\d+)*$/i, '').trim() || fallback;
}
