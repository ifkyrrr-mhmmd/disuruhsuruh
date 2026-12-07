import { ClientError } from './ClientError.js';

export class InvariantError extends ClientError {
  constructor(message, errorCode = 'INVARIANT_ERROR') {
    super(message, 400, errorCode);
    this.name = 'InvariantError';
  }
}

export default InvariantError;
