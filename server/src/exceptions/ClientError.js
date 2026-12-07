export class ClientError extends Error {
  constructor(message, statusCode = 400, errorCode = 'CLIENT_ERROR') {
    super(message);
    this.name = 'ClientError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

export default ClientError;
