import jwt from 'jsonwebtoken';
import { getAccessSecret } from '../services/auth.service.js';
import { AuthenticationError, AuthorizationError } from '../exceptions/index.js';

const TOKEN_ISSUER = 'disuruhsuruh-api';

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AuthenticationError('Akses ditolak: token autentikasi tidak ditemukan.');
  }
  return authHeader.slice('Bearer '.length).trim();
};

export const authenticate = (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    const decoded = jwt.verify(token, getAccessSecret(), {
      algorithms: ['HS256'],
      issuer: TOKEN_ISSUER,
    });
    req.user = decoded;
    return next();
  } catch (err) {
    if (err.statusCode) return next(err);
    return next(new AuthenticationError('Sesi login kedaluwarsa atau tidak valid.'));
  }
};

export const authorizeRole = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return next(new AuthenticationError('Autentikasi diperlukan.'));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(new AuthorizationError('Anda tidak memiliki izin mengakses fitur ini.'));
  }
  return next();
};

export const adminAuth = (req, res, next) => {
  const secret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    return res.status(503).json({
      status: 'error',
      error_code: 'SERVICE_UNAVAILABLE',
      message: 'Autentikasi admin belum dikonfigurasi. Hubungi pengelola sistem.',
    });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      status: 'fail',
      error_code: 'AUTHENTICATION_ERROR',
      message: 'Akses ditolak: token autentikasi admin tidak ditemukan',
    });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });
    const role = String(decoded.role || '').toUpperCase();
    if (role !== 'ADMIN') {
      return res.status(403).json({
        status: 'fail',
        error_code: 'AUTHORIZATION_ERROR',
        message: 'Akses khusus admin diperlukan',
      });
    }
    req.admin = decoded;
    req.user = { ...decoded, role: 'ADMIN' };
    return next();
  } catch {
    return res.status(401).json({
      status: 'fail',
      error_code: 'AUTHENTICATION_ERROR',
      message: 'Sesi login admin kedaluwarsa atau tidak valid',
    });
  }
};

export default { authenticate, authorizeRole, adminAuth };
