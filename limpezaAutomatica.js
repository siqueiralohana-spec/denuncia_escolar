const pool = require('./db');
const denunciasRouter = require('./routes/denuncias');

const DIAS_PARA_EXPIRAR = 30;
const UM_DIA_EM_MS = 24 * 60 * 60 * 1000;

// Apaga (arquivos + registro no banco) todas as denúncias criadas há mais
// de DIAS_PARA_EXPIRAR dias.
async function limparDenunciasAntigas() {
  try {
    const { rows } = await pool.query(
      `SELECT id FROM denuncias WHERE criado_em < now() - ($1 || ' days')::interval`,
      [DIAS_PARA_EXPIRAR]
    );

    if (rows.length === 0) {
      console.log('[limpeza automática] Nenhuma denúncia com mais de %s dias.', DIAS_PARA_EXPIRAR);
      return;
    }

    const ids = rows.map((r) => r.id);
    await denunciasRouter.apagarArquivosDoDisco(ids);
    await pool.query('DELETE FROM denuncias WHERE id = ANY($1::uuid[])', [ids]);

    console.log('[limpeza automática] %s denúncia(s) com mais de %s dias foram apagadas.', ids.length, DIAS_PARA_EXPIRAR);
  } catch (err) {
    console.error('[limpeza automática] Erro ao apagar denúncias antigas:', err);
  }
}

// Roda uma vez assim que o servidor sobe, e depois a cada 24 horas.
function iniciarLimpezaAutomatica() {
  limparDenunciasAntigas();
  setInterval(limparDenunciasAntigas, UM_DIA_EM_MS);
}

module.exports = { iniciarLimpezaAutomatica, limparDenunciasAntigas };