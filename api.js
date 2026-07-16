// ============================================================
// Endereço do backend. Se você mudar a porta no .env do backend,
// mude aqui também.
// ============================================================
const API_URL = 'http://localhost:3001/api';

function getToken() {
  return localStorage.getItem('token');
}

function getUsuario() {
  const raw = localStorage.getItem('usuario');
  return raw ? JSON.parse(raw) : null;
}

function salvarSessao(token, usuario) {
  localStorage.setItem('token', token);
  localStorage.setItem('usuario', JSON.stringify(usuario));
}

function encerrarSessao() {
  localStorage.removeItem('token');
  localStorage.removeItem('usuario');
  window.location.href = 'login.html';
}

// Garante que a página atual só pode ser vista por quem está logado.
// Coloque uma chamada a esta função no topo de painel.html e detalhe.html
function exigirLogin() {
  if (!getToken()) {
    window.location.href = 'login.html';
  }
}

// Faz uma chamada à API, incluindo o token de login quando existir.
async function apiFetch(caminho, opcoes = {}) {
  const token = getToken();
  const cabecalhos = opcoes.headers || {};

  if (token) {
    cabecalhos['Authorization'] = `Bearer ${token}`;
  }

  // Só define Content-Type JSON se o corpo não for FormData
  // (FormData define o Content-Type sozinho, com o boundary correto)
  if (opcoes.body && !(opcoes.body instanceof FormData)) {
    cabecalhos['Content-Type'] = 'application/json';
  }

  const resposta = await fetch(`${API_URL}${caminho}`, { ...opcoes, headers: cabecalhos });

  if (resposta.status === 401) {
    encerrarSessao();
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    throw new Error(dados.erro || 'Erro ao comunicar com o servidor.');
  }

  return dados;
}
