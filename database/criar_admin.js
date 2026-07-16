// ============================================================
// Script utilitário: cria (ou atualiza) um usuário da direção
// no banco de dados, com a senha já criptografada.
//
// Como usar (dentro da pasta backend):
//   node database/criar_admin.js "Nome da Pessoa" email@escola.com senha123 admin
//
// O último parâmetro (role) pode ser: admin | coordenacao | professor
// ============================================================

require('dotenv').config();
const bcrypt = require('bcrypt');
const pool = require('../db');

async function main() {
  const [nome, email, senha, role = 'admin'] = process.argv.slice(2);

  if (!nome || !email || !senha) {
    console.log('Uso: node database/criar_admin.js "Nome" email@escola.com senha123 admin');
    process.exit(1);
  }

  const senhaHash = await bcrypt.hash(senha, 10);

  const query = `
    INSERT INTO usuarios (nome, email, senha_hash, role)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (email)
    DO UPDATE SET senha_hash = EXCLUDED.senha_hash, nome = EXCLUDED.nome, role = EXCLUDED.role
    RETURNING id, nome, email, role;
  `;

  try {
    const { rows } = await pool.query(query, [nome, email, senhaHash, role]);
    console.log('Usuário criado/atualizado com sucesso:');
    console.log(rows[0]);
  } catch (err) {
    console.error('Erro ao criar usuário:', err.message);
  } finally {
    await pool.end();
  }
}

main();
