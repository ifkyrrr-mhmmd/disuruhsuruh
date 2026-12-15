import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import userRepository from '../repositories/user.repository.js';
import authRepository, { rotateRefreshToken } from '../repositories/auth.repository.js';
import { AuthenticationError, AuthorizationError, InvariantError } from '../exceptions/index.js';

const TOKEN_ISSUER = 'disuruhsuruh-api';
const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

export const getAccessSecret = () => {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret || secret.length < 32) {
    const err = new Error('JWT_ACCESS_SECRET belum dikonfigurasi (minimal 32 karakter).');
    err.statusCode = 503;
    throw err;
  }
  return secret;
};

export const getRefreshSecret = () => {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret || secret.length < 32) {
    const err = new Error('JWT_REFRESH_SECRET belum dikonfigurasi (minimal 32 karakter).');
    err.statusCode = 503;
    throw err;
  }
  return secret;
};

const signTokens = (user, sid) => {
  const payload = {
    sid,
    sub: user.id,
    userId: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
  };

  const accessToken = jwt.sign(payload, getAccessSecret(), {
    algorithm: 'HS256',
    issuer: TOKEN_ISSUER,
    expiresIn: ACCESS_TOKEN_TTL,
  });

  const refreshToken = jwt.sign(
    { sub: user.id, userId: user.id, role: user.role, jti: crypto.randomUUID() },
    getRefreshSecret(),
    {
      algorithm: 'HS256',
      issuer: TOKEN_ISSUER,
      expiresIn: REFRESH_TOKEN_TTL_SECONDS,
    }
  );

  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);
  return { accessToken, refreshToken, expiresAt };
};

export const login = async ({ portal, username, password }) => {
  const expectedRole = portal === 'admin' ? 'ADMIN' : portal === 'mitra' ? 'MITRA' : null;
  if (!expectedRole) {
    throw new InvariantError('Portal login harus bernilai admin atau mitra.');
  }

  const user = await userRepository.findByUsername(username);
  if (!user) {
    throw new AuthenticationError('Username atau password salah.');
  }

  const passwordValid = await bcrypt.compare(password, user.password_hash);
  if (!passwordValid) {
    throw new AuthenticationError('Username atau password salah.');
  }

  if (!user.is_active) {
    throw new AuthorizationError('Akun Anda dinonaktifkan. Hubungi admin disuruhsuruh.');
  }

  if (user.role !== expectedRole) {
    throw new AuthorizationError(`Akun ini tidak memiliki akses ke portal ${portal}.`);
  }

  const id = crypto.randomUUID();
  const { accessToken, refreshToken, expiresAt } = signTokens(user, id);
  await authRepository.saveRefreshToken({ id, userId: user.id, token: refreshToken, expiresAt });

  return {
    access_token: accessToken,
    refresh_token: refreshToken,
    user: userRepository.toSafeUser(user),
  };
};

export const refreshSession = async (refreshToken) => {
  let decoded;
  try {
    decoded = jwt.verify(refreshToken, getRefreshSecret(), {
      algorithms: ['HS256'],
      issuer: TOKEN_ISSUER,
    });
  } catch {
    throw new AuthenticationError('Refresh token tidak valid atau sudah kedaluwarsa.');
  }

  const stored = await authRepository.findRefreshToken(refreshToken);
  if (!stored || stored.user_id !== decoded.sub || new Date(stored.expires_at).getTime() <= Date.now()) {
    throw new AuthenticationError('Sesi sudah berakhir. Silakan login kembali.');
  }

  const user = await userRepository.findById(decoded.userId || decoded.sub);
  if (!user || !user.is_active) {
    await authRepository.revokeAllByUserId(stored.user_id);
    throw new AuthorizationError('Akun dinonaktifkan atau tidak ditemukan.');
  }

  const next = signTokens(user, stored.id);
  if (!(await rotateRefreshToken(refreshToken, next.refreshToken, next.expiresAt))) {
    throw new AuthenticationError('Sesi sudah diperbarui atau berakhir.');
  }

  return {
    access_token: next.accessToken,
    refresh_token: next.refreshToken,
    user: userRepository.toSafeUser(user),
  };
};

export const logout = async (refreshToken) => {
  if (refreshToken) {
    await authRepository.deleteRefreshToken(refreshToken);
  }
};

export const getCurrentUser = async (userId) => {
  const user = await userRepository.findById(userId);
  if (!user || !user.is_active) {
    throw new AuthenticationError('Sesi pengguna tidak aktif.');
  }
  return userRepository.toSafeUser(user);
};

export default {
  getAccessSecret,
  getRefreshSecret,
  login,
  refreshSession,
  logout,
  getCurrentUser,
};
