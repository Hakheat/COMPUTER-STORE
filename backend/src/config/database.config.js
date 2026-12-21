import 'dotenv/config';

export const databaseConfig = {
  adapter: process.env.DB_ADAPTER || 'mock',
  databaseUrl: process.env.DATABASE_URL || '',
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5000),
  database: process.env.DB_NAME || 'electronics_db',
  user: process.env.DB_USER || '',
  password: process.env.DB_PASSWORD || '',
  odbcDriver: process.env.DB_ODBC_DRIVER || 'Progress OpenEdge Driver',
  connectionString: process.env.DB_ODBC_CONNECTION_STRING || '',
};
