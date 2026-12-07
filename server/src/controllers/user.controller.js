import userService from '../services/user.service.js';

export const listUsers = async (req, res, next) => {
  try {
    const users = await userService.listUsers(req.query);
    return res.status(200).json({
      status: 'success',
      data: { total: users.length, users },
    });
  } catch (err) {
    return next(err);
  }
};

export const createUser = async (req, res, next) => {
  try {
    const user = await userService.createUser(req.body);
    return res.status(201).json({
      status: 'success',
      message: `Akun ${user.role} berhasil dibuat`,
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
};

export const updateUserStatus = async (req, res, next) => {
  try {
    const user = await userService.updateUserStatus({
      targetUserId: req.params.id,
      isActive: req.body.is_active,
      actingUserId: req.user.userId || req.user.sub,
    });
    return res.status(200).json({
      status: 'success',
      message: user.is_active ? 'Akun diaktifkan kembali' : 'Akun dinonaktifkan dan sesi dicabut',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
};

export const resetUserPassword = async (req, res, next) => {
  try {
    const user = await userService.resetUserPassword({
      targetUserId: req.params.id,
      newPassword: req.body.new_password,
    });
    return res.status(200).json({
      status: 'success',
      message: 'Password berhasil direset dan seluruh sesi lama dicabut',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
};

export const updateMitraAvailability = async (req, res, next) => {
  try {
    const user = await userService.updateMitraAvailability(
      req.user.userId || req.user.sub,
      req.body.is_available
    );
    return res.status(200).json({
      status: 'success',
      message: user.is_available ? 'Status diubah menjadi Siap Kerja' : 'Status diubah menjadi Libur',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
};

export default {
  listUsers,
  createUser,
  updateUserStatus,
  resetUserPassword,
  updateMitraAvailability,
};
