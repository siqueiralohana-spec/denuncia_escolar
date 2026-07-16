const form = document.getElementById('form-denuncia');
const erroForm = document.getElementById('erro-form');
const btnEnviar = document.getElementById('btn-enviar');

// Mostra/esconde o campo "quem viu" conforme a resposta sobre testemunhas
document.querySelectorAll('input[name="existem_testemunhas"]').forEach((radio) => {
  radio.addEventListener('change', (e) => {
    document.getElementById('campo-testemunhas').style.display =
      e.target.value === 'true' ? 'block' : 'none';
  });
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  erroForm.style.display = 'none';
  btnEnviar.disabled = true;
  btnEnviar.textContent = 'Enviando...';

  try {
    const dadosFormulario = new FormData(form);

    const resposta = await fetch(`${API_URL}/denuncias`, {
      method: 'POST',
      body: dadosFormulario,
    });

    const dados = await resposta.json();

    if (!resposta.ok) {
      throw new Error(dados.erro || 'Não foi possível enviar a denúncia.');
    }

    document.getElementById('codigo-gerado').textContent = dados.codigo;
    document.getElementById('area-formulario').style.display = 'none';
    document.getElementById('area-sucesso').style.display = 'block';
    window.scrollTo(0, 0);
  } catch (err) {
    erroForm.textContent = err.message;
    erroForm.style.display = 'block';
    btnEnviar.disabled = false;
    btnEnviar.textContent = 'Enviar denúncia';
  }
});
