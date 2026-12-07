import { ClientError } from '../exceptions/ClientError.js';

export const errorHandler = (err, req, res, next) => {
  if (err instanceof ClientError) {
    return res.status(err.statusCode).json({
      status: 'fail',
      error_code: err.errorCode,
      message: err.message,
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) console.error('[SERVER ERROR]', err);

  const message = statusCode >= 500 && !isDev
    ? 'Terjadi kendala pada server. Silakan coba lagi.'
    : err.message || 'Terjadi kendala pada server.';

  return res.status(statusCode).json({
    status: statusCode >= 500 ? 'error' : 'fail',
    error_code: err.errorCode || (statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'CLIENT_ERROR'),
    message,
    ...(isDev && { stack: err.stack }),
  });
};

export default errorHandler;
