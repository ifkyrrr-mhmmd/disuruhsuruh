import { ClientError } from './ClientError.js';

export class ConflictError extends ClientError {
  constructor(message = 'Konflik status atau data sudah ada') {
    super(message, 409, 'CONFLICT');
    this.name = 'ConflictError';
  }
}

export default ConflictError;
