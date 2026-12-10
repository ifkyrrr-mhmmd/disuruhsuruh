import bcrypt from 'bcryptjs';
import userRepository from '../repositories/user.repository.js';
import authRepository from '../repositories/auth.repository.js';
import { ConflictError, InvariantError, NotFoundError } from '../exceptions/index.js';

export const listUsers = async (filters) => {
  return userRepository.listUsers(filters);
};

export const createUser = async ({ name, username, phone, password, role }) => {
  const cleanUsername = username.trim().toLowerCase();
  const cleanPhone = phone.trim();

  const existingUsername = await userRepository.findByUsername(cleanUsername);
  if (existingUsername) {
    throw new ConflictError(`Username '${cleanUsername}' sudah digunakan.`);
  }

  const existingPhone = await userRepository.findByPhone(cleanPhone);
  if (existingPhone) {
    throw new ConflictError(`Nomor WhatsApp '${cleanPhone}' sudah terdaftar.`);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  return userRepository.createUser({
    name: name.trim(),
    username: cleanUsername,
    phone: cleanPhone,
    password_hash: passwordHash,
    role,
    is_active: true,
    is_available: true,
  });
};

export const updateUserStatus = async ({ targetUserId, isActive, actingUserId }) => {
  if (targetUserId === actingUserId && !isActive) {
    throw new InvariantError('Admin tidak dapat menonaktifkan akun sendiri.');
  }

  const updated = await userRepository.updateActiveStatus(targetUserId, isActive);
  if (!updated) {
    throw new NotFoundError('Akun pengguna tidak ditemukan.');
  }

  if (!isActive) {
    await authRepository.revokeAllByUserId(targetUserId);
  }
  return updated;
};

export const resetUserPassword = async ({ targetUserId, newPassword }) => {
  const existing = await userRepository.findById(targetUserId);
  if (!existing) {
    throw new NotFoundError('Akun pengguna tidak ditemukan.');
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const updated = await userRepository.updatePasswordHash(targetUserId, passwordHash);
  await authRepository.revokeAllByUserId(targetUserId);
  return updated;
};

export const updateMitraAvailability = async (mitraId, isAvailable) => {
  const updated = await userRepository.updateAvailability(mitraId, isAvailable);
  if (!updated) {
    throw new NotFoundError('Akun mitra tidak ditemukan.');
  }
  return updated;
};

export default {
  listUsers,
  createUser,
  updateUserStatus,
  resetUserPassword,
  updateMitraAvailability,
};
