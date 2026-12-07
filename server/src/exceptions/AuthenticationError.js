import { ClientError } from './ClientError.js';

export class AuthenticationError extends ClientError {
  constructor(message = 'Autentikasi gagal atau sesi tidak valid') {
    super(message, 401, 'AUTHENTICATION_ERROR');
    this.name = 'AuthenticationError';
  }
}

export default AuthenticationError;
