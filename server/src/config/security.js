const check = (ok, name) => {
  if (!ok) throw new Error('Konfigurasi produksi tidak valid: ' + name);
};

export function databaseOptions(connectionString, env = process.env) {
  const ssl = { rejectUnauthorized: true };
  if (env.NODE_ENV !== 'production') return { connectionString, ssl };
  check(connectionString && URL.canParse(connectionString), 'DATABASE_URL');
  const url = new URL(connectionString);
  check(['postgres:', 'postgresql:'].includes(url.protocol) && url.hostname &&
    !connectionString.includes('npg_xxxx') && !connectionString.includes('neon-db-host'), 'DATABASE_URL');
  // pg parses TLS query parameters after the explicit ssl object.
  for (const key of [...url.searchParams.keys()]) {
    if (/^(ssl|uselibpqcompat)/i.test(key)) url.searchParams.delete(key);
  }
  return { connectionString: url.href, ssl };
}

export function validateDeployment(env) {
  if (env.RENDER === 'true') check(env.NODE_ENV === 'production', 'NODE_ENV');
  if (env.NODE_ENV !== 'production') return;
  databaseOptions(env.DATABASE_URL, env);
  for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
    check(env[key]?.trim().length >= 32 && !/change[_-]?me|xxxx|placeholder/i.test(env[key]), key);
  }
  check(env.JWT_ACCESS_SECRET !== env.JWT_REFRESH_SECRET, 'JWT_ACCESS_SECRET / JWT_REFRESH_SECRET');
  check(/^[0-9a-f]{64}$/i.test(env.REFUND_ENCRYPTION_KEY || ''), 'REFUND_ENCRYPTION_KEY');
  check(env.FRONTEND_URL?.split(',').every(item => {
    const origin = item.trim();
    return URL.canParse(origin) && origin.startsWith('https://') &&
      new URL(origin).origin === origin && !origin.includes('*');
  }), 'FRONTEND_URL');
  check(/^[0-3]$/.test(env.TRUST_PROXY_HOPS ?? '0'), 'TRUST_PROXY_HOPS');
  check(!env.PAYMENT_MOCK_ENABLED || env.PAYMENT_MOCK_ENABLED === 'false', 'PAYMENT_MOCK_ENABLED');
  check(['true', 'false'].includes(env.MIDTRANS_IS_PRODUCTION), 'MIDTRANS_IS_PRODUCTION');
  const sandbox = env.MIDTRANS_IS_PRODUCTION === 'false';
  check(env.MIDTRANS_SERVER_KEY?.length > 12 && !env.MIDTRANS_SERVER_KEY.includes('xxxx') &&
    env.MIDTRANS_SERVER_KEY.startsWith('SB-') === sandbox, 'MIDTRANS_SERVER_KEY / MIDTRANS_IS_PRODUCTION');
  check(env.MIDTRANS_SIGNATURE_SECRET_KEY?.trim() &&
    env.MIDTRANS_SIGNATURE_SECRET_KEY !== env.MIDTRANS_SERVER_KEY, 'MIDTRANS_SIGNATURE_SECRET_KEY');
  for (const key of ['AE_PREDICT_BASE_URL', 'RAG_API_URL', 'SENTIMENT_API_URL', 'AI_SERVICE_URL']) {
    if (env[key]) check(URL.canParse(env[key]) && new URL(env[key]).protocol === 'https:', key);
  }
}
