import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

{/*const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'urban_service_db',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});*/}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

console.log('DATABASE CONFIG CHECK:', {
  databaseUrlExists: Boolean(process.env.DATABASE_URL),
  databaseHost: process.env.DATABASE_URL
    ? new URL(process.env.DATABASE_URL).hostname
    : 'DATABASE_URL NOT SET',
});
pool.on('error', (err) => {
  console.error('Unexpected idle PostgreSQL client error:', err);
  process.exit(-1);
});

export const query = (text, params) => pool.query(text, params);
export const getClient = () => pool.connect();

export default pool;