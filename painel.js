exigirLogin();

const usuario = getUsuario();
if (usuario) {
  document.getElementById('nome-usuario').textContent = `${usuario.nome} (${usuario.role})`;
}

document.getElementById('link-sair').addEventListener('click', (e) => {
  e.preventDefault();
  encerrarSessao();
});

document.getElementById('btn-atualizar').addEventListener('click', carregarDenuncias);

const ROTULOS_TIPO_STATUS = {
  nova: 'Nova',
  em_analise: 'Em análise',
  em_andamento: 'Em andamento',
  concluida: 'Concluída',
  arquivada: 'Arquivada',
};

async function carregarDenuncias() {
  const corpo = document.getElementById('corpo-tabela');
  const vazio = document.getElementById('vazio');
  corpo.innerHTML = '';

  try {
    const denuncias = await apiFetch('/denuncias');

    if (denuncias.length === 0) {
      vazio.style.display = 'block';
      return;
    }
    vazio.style.display = 'none';

    const ehAdmin = usuario && usuario.role === 'admin';

    denuncias.forEach((d, i) => {
      const tr = document.createElement('tr');
      tr.className = 'row-link';
      tr.addEventListener('click', () => {
        window.location.href = `detalhe.html?id=${d.id}`;
      });

      const numero = String(i + 1).padStart(3, '0');
      const data = d.data_ocorrencia
        ? new Date(d.data_ocorrencia).toLocaleDateString('pt-BR')
        : new Date(d.criado_em).toLocaleDateString('pt-BR');

      tr.innerHTML = `
        <td>#${numero}</td>
        <td>${data}</td>
        <td>${d.tipo_ocorrencia}</td>
        <td>${d.local_ocorrencia}</td>
        <td><span class="badge badge-${d.status}">${ROTULOS_TIPO_STATUS[d.status]}</span></td>
        <td>${ehAdmin ? '<button class="btn btn-outline btn-small btn-apagar">Apagar</button>' : ''}</td>
      `;

      if (ehAdmin) {
        tr.querySelector('.btn-apagar').addEventListener('click', (e) => {
          e.stopPropagation();
          apagarDenuncia(d.id, numero);
        });
      }

      corpo.appendChild(tr);
    });
  } catch (err) {
    corpo.innerHTML = `<tr><td colspan="5">Erro ao carregar denúncias: ${err.message}</td></tr>`;
  }
}

async function apagarDenuncia(id, numero) {
  const confirmar = window.confirm(
    `Apagar a denúncia #${numero}? Essa ação não pode ser desfeita.`
  );
  if (!confirmar) return;

  try {
    await apiFetch(`/denuncias/${id}`, { method: 'DELETE' });
    carregarDenuncias();
  } catch (err) {
    alert(`Erro ao apagar: ${err.message}`);
  }
}

carregarDenuncias();