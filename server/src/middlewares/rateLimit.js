const buckets = new Map();
let nextCleanup = 0;

/** Simple per-process limiter for public endpoints. Use a shared store before horizontal scaling. */
export const rateLimit = ({ windowMs = 15 * 60 * 1000, max = 30, byAccount = false, perOrder = false, message = 'Terlalu banyak permintaan. Coba lagi beberapa saat.' } = {}) => {
  return (req, res, next) => {
    const now = Date.now();
    if (buckets.size > 5000 && now >= nextCleanup) {
      nextCleanup = now + 60_000;
      for (const [bucketKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(bucketKey);
      }
    }
    const subject = byAccount ? req.body.username.toLowerCase() : req.ip;
    const key = [perOrder ? req.params.nanoId : '', byAccount ? 'account' : 'ip', subject, req.method, req.baseUrl, req.route.path].join(':');
    const current = buckets.get(key);
    if (byAccount) {
      res.once('finish', () => {
        if (res.statusCode === 200) buckets.delete(key);
      });
    }
    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    current.count += 1;
    if (current.count > max) {
      const retryAfter = Math.ceil((current.resetAt - now) / 1000);
      res.setHeader('Retry-After', retryAfter);
      return res.status(429).json({ status: 'fail', message, retry_after: retryAfter });
    }
    return next();
  };
};

export default rateLimit;
