import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Run schema.sql without selecting a default database, because the file creates it.
const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

const connection = await mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  multipleStatements: true,
});

await connection.query(sql);
await connection.end();
console.log('Schema applied to database:', process.env.DB_NAME || 'leetcode_digest');
