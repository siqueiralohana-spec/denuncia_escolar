document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const erroEl = document.getElementById('erro-login');
  erroEl.style.display = 'none';

  const email = document.getElementById('email').value.trim();
  const senha = document.getElementById('senha').value;

  try {
    const dados = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, senha }),
    });

    salvarSessao(dados.token, dados.usuario);
    window.location.href = 'painel.html';
  } catch (err) {
    erroEl.textContent = err.message;
    erroEl.style.display = 'block';
  }
});
