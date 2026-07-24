// Configura a conexão com o PostgreSQL.
// - No seu computador: usa DB_HOST/DB_USER/... do arquivo .env (como já era).
// - Na nuvem (Render): basta definir a variável DATABASE_URL com a "connection
//   string" do Aiven/Supabase, que o código detecta sozinho e liga o SSL exigido
//   por esses serviços.
const { Pool } = require('pg');

console.log('DATABASE_URL está definida?', !!process.env.DATABASE_URL);

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    })
  : new Pool({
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