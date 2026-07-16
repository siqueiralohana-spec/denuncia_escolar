// Configura a conexão com o PostgreSQL usando as variáveis do arquivo .env
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'denuncia_escolar',
});

pool.on('error', (err) => {
  console.error('Erro inesperado na conexão com o PostgreSQL:', err);
});

module.exports = pool;
