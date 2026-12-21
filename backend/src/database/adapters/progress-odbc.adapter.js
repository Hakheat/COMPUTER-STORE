import { ServiceUnavailableError } from '../../common/exceptions/app.error.js';

/**
 * Progress OpenEdge ODBC Adapter.
 * Uses parameterized queries (`?` placeholders) via the optional `odbc` package.
 * Never assumes Prisma or unsupported ORMs work with Progress SQL.
 */
export class ProgressOdbcAdapter {
  constructor(config) {
    this.config = config;
    this.name = 'progress-odbc';
    this.isMock = false;
    this.pool = null;
  }

  buildConnectionString() {
    if (this.config.connectionString) return this.config.connectionString;
    if (!this.config.host || !this.config.database || !this.config.user) {
      throw new ServiceUnavailableError(
        'Progress OpenEdge ODBC configuration incomplete. Set DB_HOST, DB_NAME, DB_USER, DB_PASSWORD (or DB_ODBC_CONNECTION_STRING).'
      );
    }
    return [
      `DRIVER={${this.config.odbcDriver}}`,
      `HOST=${this.config.host}`,
      `PORT=${this.config.port}`,
      `DB=${this.config.database}`,
      `UID=${this.config.user}`,
      `PWD=${this.config.password}`,
    ].join(';');
  }

  async connect() {
    let odbc;
    try {
      odbc = await import('odbc');
    } catch {
      throw new ServiceUnavailableError(
        'Optional package "odbc" is not installed or unixODBC Progress driver is missing. Install Progress OpenEdge ODBC driver and run `npm install odbc`.'
      );
    }
    const connStr = this.buildConnectionString();
    this.pool = await odbc.pool({ connectionString: connStr, initialSize: 1, maxSize: 10 });
    return this;
  }

  async query(sql, params = []) {
    if (!this.pool) {
      throw new ServiceUnavailableError('Progress ODBC adapter is not connected.');
    }
    return this.pool.query(sql, params);
  }

  async withTransaction(work) {
    if (!this.pool) {
      throw new ServiceUnavailableError('Progress ODBC adapter is not connected.');
    }
    const connection = await this.pool.connect();
    try {
      await connection.beginTransaction();
      const result = await work({
        query: (sql, params = []) => connection.query(sql, params),
      });
      await connection.commit();
      return result;
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      await connection.close();
    }
  }

  async healthCheck() {
    if (!this.pool) {
      return { connected: false, adapter: this.name, mode: 'unconnected' };
    }
    await this.pool.query('SELECT 1 FROM SYSPROGRESS.SYSTABLES WHERE TBL = ?', ['SYSTABLES']);
    return { connected: true, adapter: this.name, mode: 'live' };
  }
}
