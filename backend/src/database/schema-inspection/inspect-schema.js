/**
 * Read-only Progress OpenEdge SQL Schema Inspection Utility.
 * Safe: executes SELECT queries against SYSPROGRESS system catalog only.
 */
import { databaseConfig } from '../../config/database.config.js';
import { ProgressOdbcAdapter } from '../adapters/progress-odbc.adapter.js';

async function run() {
  if (databaseConfig.adapter !== 'progress-odbc') {
    console.log('[inspect-schema] DB_ADAPTER is not set to "progress-odbc".');
    console.log('[inspect-schema] Set DB_ADAPTER=progress-odbc and configure Progress OpenEdge ODBC credentials in backend/.env first.');
    process.exit(0);
  }

  const adapter = new ProgressOdbcAdapter(databaseConfig);
  await adapter.connect();

  const tables = await adapter.query(
    "SELECT OWNER, TBL, TBLTYPE FROM SYSPROGRESS.SYSTABLES WHERE OWNER <> 'SYSPROGRESS' ORDER BY OWNER, TBL"
  );
  console.log(JSON.stringify({ tableCount: tables.length, tables }, null, 2));
}

run().catch((err) => {
  console.error('[inspect-schema] Error:', err.message);
  process.exit(1);
});
