const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db');

const router = express.Router();

// POST /api/auth/login
// Recebe email e senha, devolve um token JWT se estiver correto.
router.post('/login', async (req, res) => {
  const { email, senha } = req.body;

  if (!email || !senha) {
    return res.status(400).json({ erro: 'Informe email e senha.' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT id, nome, email, senha_hash, role FROM usuarios WHERE email = $1',
      [email.toLowerCase().trim()]
    );

    const usuario = rows[0];

    // Mesma mensagem de erro tanto para "não existe" quanto para "senha errada",
    // para não dar pistas a quem estiver tentando adivinhar.
    if (!usuario) {
      return res.status(401).json({ erro: 'Email ou senha incorretos.' });
    }

    const senhaConfere = await bcrypt.compare(senha, usuario.senha_hash);
    if (!senhaConfere) {
      return res.status(401).json({ erro: 'Email ou senha incorretos.' });
    }

    const token = jwt.sign(
      { id: usuario.id, nome: usuario.nome, email: usuario.email, role: usuario.role },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({
      token,
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, role: usuario.role },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro no servidor ao tentar fazer login.' });
  }
});

module.exports = router;
