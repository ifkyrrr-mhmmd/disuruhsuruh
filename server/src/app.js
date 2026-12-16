import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import customerRoutes from './routes/customer.routes.js';
import mitraRoutes from './routes/mitra.routes.js';
import adminRoutes from './routes/admin.routes.js';
import chatRoutes from './routes/chat.routes.js';
import pricingRoutes from './routes/pricing.routes.js';
import legacyOrderRoutes from './routes/legacyOrder.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import legacyAdminRoutes from './routes/legacyAdmin.routes.js';
import errorHandler from './middlewares/errorHandler.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || 0));
app.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
});
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const isProd = process.env.NODE_ENV === 'production';

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    if (!isProd && allowedOrigins.includes('*')) return callback(null, true);
    const error = new Error('Origin tidak diizinkan oleh kebijakan CORS.');
    error.statusCode = 403;
    error.errorCode = 'CORS_FORBIDDEN';
    return callback(error);
  },
  credentials: true,
}));

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

if (process.env.NODE_ENV !== 'test') {
  // Route templates omit receipt IDs, chat tokens, and raw query strings.
  app.use(morgan((tokens, req, res) => [
    tokens.method(req, res), req.route?.path || 'unmatched',
    tokens.status(req, res), tokens['response-time'](req, res), 'ms',
  ].join(' ')));
}

app.get('/healthz', (req, res) => res.status(200).json({ status: 'ok' }));

app.use('/api/v1', healthRoutes);
app.use('/api/v1', authRoutes);
app.use('/api/v1', userRoutes);
app.use('/api/v1', customerRoutes);
app.use('/api/v1', mitraRoutes);
app.use('/api/v1', adminRoutes);
app.use('/api/v1', chatRoutes);
app.use('/api/v1', pricingRoutes);
app.use('/api/v1', legacyOrderRoutes);
app.use('/api/v1', paymentRoutes);
app.use('/api/v1', legacyAdminRoutes);

app.use((req, res) => {
  res.status(404).json({
    status: 'fail',
    error_code: 'NOT_FOUND',
    message: 'Rute tidak ditemukan.',
  });
});

app.use(errorHandler);

export default app;
