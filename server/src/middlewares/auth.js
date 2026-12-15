import { isActiveSession } from '../repositories/auth.repository.js';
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

export const authenticate = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    const decoded = jwt.verify(token, getAccessSecret(), {
      algorithms: ['HS256'],
      issuer: TOKEN_ISSUER,
    });
    req.user = decoded;
  } catch (err) {
    if (err.statusCode) return next(err);
    return next(new AuthenticationError('Sesi login kedaluwarsa atau tidak valid.'));
  }
  try {
    if (!(await isActiveSession(req.user))) return next(new AuthenticationError('Sesi sudah berakhir.'));
    return next();
  } catch (err) {
    return next(err);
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

export default { authenticate, authorizeRole };
