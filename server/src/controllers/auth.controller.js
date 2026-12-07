import authService from '../services/auth.service.js';

export const login = async (req, res, next) => {
  try {
    const result = await authService.login(req.body);
    return res.status(200).json({
      status: 'success',
      message: 'Login berhasil',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

export const refresh = async (req, res, next) => {
  try {
    const result = await authService.refreshSession(req.body.refresh_token);
    return res.status(200).json({
      status: 'success',
      message: 'Token berhasil diperbarui',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

export const logout = async (req, res, next) => {
  try {
    await authService.logout(req.body.refresh_token);
    return res.status(200).json({
      status: 'success',
      message: 'Logout berhasil',
    });
  } catch (err) {
    return next(err);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await authService.getCurrentUser(req.user.userId || req.user.sub);
    return res.status(200).json({
      status: 'success',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
};

export default { login, refresh, logout, getMe };
