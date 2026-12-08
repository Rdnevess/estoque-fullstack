import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true, // DECIMAL chega como número, não string
  dateStrings: true,    // DATE chega como 'AAAA-MM-DD', sem fuso
  allowPublicKeyRetrieval: true, // MySQL 8+ (caching_sha2_password) sem SSL
});

export default pool;
