export class AuditError extends Error {
  /**
   * @param {string} message  Human readable, safe to show to end users.
   * @param {number} status   HTTP status to return from the API.
   * @param {string} code     Stable machine-readable error code.
   */
  constructor(message, status = 400, code = 'AUDIT_ERROR') {
    super(message);
    this.name = 'AuditError';
    this.status = status;
    this.code = code;
  }
}
