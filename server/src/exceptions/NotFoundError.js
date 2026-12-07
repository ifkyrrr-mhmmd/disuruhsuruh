import { ClientError } from './ClientError.js';

export class NotFoundError extends ClientError {
  constructor(message = 'Resource tidak ditemukan') {
    super(message, 404, 'NOT_FOUND');
    this.name = 'NotFoundError';
  }
}

export default NotFoundError;
