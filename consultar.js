const ETAPAS = [
  { chave: 'nova', rotulo: 'Recebida' },
  { chave: 'em_analise', rotulo: 'Em análise' },
  { chave: 'em_andamento', rotulo: 'Em andamento' },
  { chave: 'concluida', rotulo: 'Concluída' },
];

document.getElementById('form-consulta').addEventListener('submit', async (e) => {
  e.preventDefault();
  const erroEl = document.getElementById('erro-consulta');
  const resultadoEl = document.getElementById('resultado');
  erroEl.style.display = 'none';
  resultadoEl.style.display = 'none';

  const codigo = document.getElementById('input-codigo').value.trim().toUpperCase();

  try {
    const resposta = await fetch(`${API_URL}/denuncias/codigo/${codigo}`);
    const dados = await resposta.json();

    if (!resposta.ok) {
      throw new Error(dados.erro || 'Código não encontrado.');
    }

    document.getElementById('codigo-mostrado').textContent = `#${dados.codigo}`;
    document.getElementById('tipo-mostrado').textContent = dados.tipo_ocorrencia;
    document.getElementById('data-mostrada').textContent = new Date(dados.criado_em).toLocaleDateString('pt-BR');

    const tracker = document.getElementById('tracker');
    tracker.innerHTML = '';

    if (dados.status === 'arquivada') {
      tracker.innerHTML = '<p style="text-align:center;width:100%;">Esta denúncia foi arquivada pela direção.</p>';
    } else {
      const indiceAtual = ETAPAS.findIndex((etapa) => etapa.chave === dados.status);
      ETAPAS.forEach((etapa, i) => {
        const div = document.createElement('div');
        div.className = 'status-step' + (i <= indiceAtual ? ' done' : '');
        div.innerHTML = `<div class="circle"></div>${etapa.rotulo}`;
        tracker.appendChild(div);
      });
    }

    resultadoEl.style.display = 'block';
  } catch (err) {
    erroEl.textContent = err.message;
    erroEl.style.display = 'block';
  }
});
