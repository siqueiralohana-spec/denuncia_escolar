const jwt = require('jsonwebtoken');

// Verifica se a requisição tem um token JWT válido no cabeçalho
// Authorization: Bearer <token>
function autenticar(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ erro: 'Token não fornecido.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.usuario = payload; // { id, nome, email, role }
    next();
  } catch (err) {
    return res.status(401).json({ erro: 'Token inválido ou expirado.' });
  }
}

// Restringe uma rota a determinados papéis (roles).
// Uso: exigirRole('admin')  ou  exigirRole('admin', 'coordenacao')
function exigirRole(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.usuario || !rolesPermitidos.includes(req.usuario.role)) {
      return res.status(403).json({ erro: 'Você não tem permissão para fazer isso.' });
    }
    next();
  };
}

module.exports = { autenticar, exigirRole };