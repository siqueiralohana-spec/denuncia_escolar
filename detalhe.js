exigirLogin();

document.getElementById('link-sair').addEventListener('click', (e) => {
  e.preventDefault();
  encerrarSessao();
});

const ROTULOS_STATUS = {
  nova: 'Nova',
  em_analise: 'Em análise',
  em_andamento: 'Em andamento',
  concluida: 'Concluída',
  arquivada: 'Arquivada',
};

const params = new URLSearchParams(window.location.search);
const id = params.get('id');
const conteudo = document.getElementById('conteudo');

function formatarData(valor) {
  if (!valor) return '—';
  return new Date(valor).toLocaleDateString('pt-BR');
}

function iconeArquivo(mime) {
  if (!mime) return '📎';
  if (mime.startsWith('image/')) return '📷';
  if (mime.startsWith('video/')) return '🎥';
  return '📎';
}

async function carregar() {
  if (!id) {
    conteudo.innerHTML = '<p>Denúncia não especificada.</p>';
    return;
  }

  try {
    const d = await apiFetch(`/denuncias/${id}`);
    renderizar(d);
  } catch (err) {
    conteudo.innerHTML = `<p>Erro ao carregar a denúncia: ${err.message}</p>`;
  }
}

function renderizar(d) {
  conteudo.innerHTML = `
    <div class="card">
      <div class="top-actions">
        <h2 style="margin:0;">Denúncia #${d.codigo}</h2>
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="badge badge-${d.status}">${ROTULOS_STATUS[d.status]}</span>
          ${getUsuario()?.role === 'admin' ? '<button class="btn btn-outline btn-small" id="btn-apagar-denuncia">Apagar denúncia</button>' : ''}
        </div>
      </div>

      <div class="detail-grid">
        <div class="detail-item"><div class="label">Tipo da ocorrência</div><div class="value">${d.tipo_ocorrencia}</div></div>
        <div class="detail-item"><div class="label">Local</div><div class="value">${d.local_ocorrencia}</div></div>
        <div class="detail-item"><div class="label">Data aproximada</div><div class="value">${formatarData(d.data_ocorrencia)}</div></div>
        <div class="detail-item"><div class="label">Horário</div><div class="value">${d.horario_ocorrencia || '—'}</div></div>
        <div class="detail-item"><div class="label">Turma</div><div class="value">${d.turma || '—'}</div></div>
        <div class="detail-item"><div class="label">Já aconteceu antes?</div><div class="value">${
          d.frequencia === 'primeira_vez' ? 'Foi a primeira vez' :
          d.frequencia === 'ja_aconteceu' ? 'Já aconteceu outras vezes' : 'Não sei'
        }</div></div>
      </div>

      <div class="step-title"><h3>Relato</h3></div>
      <p>${d.descricao.replace(/\n/g, '<br>')}</p>

      <div class="detail-grid">
        <div class="detail-item"><div class="label">Quem sofreu</div><div class="value">${d.vitima || 'Não informado'}</div></div>
        <div class="detail-item"><div class="label">Quem praticou</div><div class="value">${d.praticante || 'Não informado'}</div></div>
        <div class="detail-item"><div class="label">Testemunhas</div><div class="value">${
          d.existem_testemunhas ? (d.testemunhas || 'Sim, mas não especificado') : 'Nenhuma informada'
        }</div></div>
      </div>

      ${d.informacoes_extra ? `
        <div class="step-title"><h3>Informações adicionais</h3></div>
        <p>${d.informacoes_extra.replace(/\n/g, '<br>')}</p>
      ` : ''}

      <div class="step-title"><h3>Provas anexadas</h3></div>
      <div class="attachments">
        ${
          d.arquivos.length === 0
            ? '<span class="hint">Nenhum arquivo anexado.</span>'
            : d.arquivos.map((a) => `
                <a class="attachment-chip" target="_blank"
                   href="http://localhost:3001/uploads/${a.nome_arquivo}">
                   ${iconeArquivo(a.tipo_mime)} ${a.nome_original}
                </a>`).join('')
        }
      </div>
    </div>

    <div class="card">
      <h3>Situação e observações da direção</h3>
      <p class="hint">Este campo não é visível para os alunos.</p>

      <label>Status</label>
      <select id="select-status">
        ${Object.entries(ROTULOS_STATUS).map(([valor, rotulo]) =>
          `<option value="${valor}" ${valor === d.status ? 'selected' : ''}>${rotulo}</option>`
        ).join('')}
      </select>

      <label>Observações internas</label>
      <textarea id="texto-observacoes" placeholder="Ex: Conversado com a professora da turma em 09/07. Agendada reunião com os responsáveis.">${d.observacoes_internas || ''}</textarea>

      <p id="msg-salvar" class="hint" style="display:none;"></p>

      <div style="margin-top:18px;">
        <button class="btn btn-primary" id="btn-salvar">Salvar alterações</button>
      </div>
    </div>
  `;

  const btnApagar = document.getElementById('btn-apagar-denuncia');
  if (btnApagar) {
    btnApagar.addEventListener('click', async () => {
      const confirmar = window.confirm(`Apagar a denúncia #${d.codigo}? Essa ação não pode ser desfeita.`);
      if (!confirmar) return;

      try {
        await apiFetch(`/denuncias/${id}`, { method: 'DELETE' });
        window.location.href = 'painel.html';
      } catch (err) {
        alert(`Erro ao apagar: ${err.message}`);
      }
    });
  }

  document.getElementById('btn-salvar').addEventListener('click', async () => {
    const msg = document.getElementById('msg-salvar');
    const btn = document.getElementById('btn-salvar');
    btn.disabled = true;
    btn.textContent = 'Salvando...';

    try {
      await apiFetch(`/denuncias/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: document.getElementById('select-status').value,
          observacoes_internas: document.getElementById('texto-observacoes').value,
        }),
      });
      msg.textContent = 'Alterações salvas com sucesso.';
      msg.style.color = 'var(--success)';
      msg.style.display = 'block';
      carregar();
    } catch (err) {
      msg.textContent = `Erro ao salvar: ${err.message}`;
      msg.style.color = 'var(--danger)';
      msg.style.display = 'block';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Salvar alterações';
    }
  });
}

carregar();