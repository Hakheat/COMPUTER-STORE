import { databaseConfig } from '../config/database.config.js';
import { MockDatabaseAdapter } from './adapters/mock.adapter.js';
import { PostgresDatabaseAdapter } from './adapters/postgres.adapter.js';
import { ProgressOdbcAdapter } from './adapters/progress-odbc.adapter.js';

let activeAdapter = null;

export async function initializeDatabase() {
  if (activeAdapter) return activeAdapter;

  if (databaseConfig.adapter === 'postgres') {
    const adapter = new PostgresDatabaseAdapter(databaseConfig);
    await adapter.connect();
    activeAdapter = adapter;
    return activeAdapter;
  }

  if (databaseConfig.adapter === 'progress-odbc') {
    const adapter = new ProgressOdbcAdapter(databaseConfig);
    await adapter.connect();
    activeAdapter = adapter;
    return activeAdapter;
  }

  const mock = new MockDatabaseAdapter();
  await mock.connect();
  activeAdapter = mock;
  return activeAdapter;
}

export function getDatabase() {
  if (!activeAdapter) {
    throw new Error('Database not initialized. Call initializeDatabase() first.');
  }
  return activeAdapter;
}
