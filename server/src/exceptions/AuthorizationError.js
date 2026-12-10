import { ClientError } from './ClientError.js';

export class AuthorizationError extends ClientError {
  constructor(message = 'Anda tidak memiliki izin mengakses resource ini') {
    super(message, 403, 'AUTHORIZATION_ERROR');
    this.name = 'AuthorizationError';
  }
}

export default AuthorizationError;
