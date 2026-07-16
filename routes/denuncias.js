const express = require('express');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs/promises');
const pool = require('../db');
const { autenticar, exigirRole } = require('../middleware/auth');

const PASTA_UPLOADS = path.join(__dirname, '..', 'uploads');

// Apaga do disco os arquivos (fotos/vídeos) ligados a uma lista de denúncias.
// Não derruba a operação se algum arquivo já não existir mais no disco.
async function apagarArquivosDoDisco(denunciaIds) {
  if (denunciaIds.length === 0) return;
  const { rows } = await pool.query(
    `SELECT nome_arquivo FROM arquivos WHERE denuncia_id = ANY($1::uuid[])`,
    [denunciaIds]
  );
  await Promise.all(
    rows.map((arquivo) =>
      fs.unlink(path.join(PASTA_UPLOADS, arquivo.nome_arquivo)).catch(() => {})
    )
  );
}

const router = express.Router();

// --------------------------------------------------------------
// Configuração do upload de arquivos (fotos, prints, vídeos)
// --------------------------------------------------------------
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '..', 'uploads')),
  filename: (req, file, cb) => {
    const sufixo = crypto.randomBytes(8).toString('hex');
    const extensao = path.extname(file.originalname);
    cb(null, `${Date.now()}-${sufixo}${extensao}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB por arquivo
  fileFilter: (req, file, cb) => {
    const permitidos = ['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/quicktime'];
    if (permitidos.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Tipo de arquivo não permitido.'));
  },
});

// Gera um código de acompanhamento legível, ex: A7K9XQ2
function gerarCodigo() {
  const caracteres = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0/O/1/I para evitar confusão
  let codigo = '';
  for (let i = 0; i < 7; i++) {
    codigo += caracteres[crypto.randomInt(0, caracteres.length)];
  }
  return codigo;
}

// Gera um hash do IP (nunca armazenamos o IP em texto puro)
function hashIp(ip) {
  return crypto.createHash('sha256').update(ip || '').digest('hex');
}

// --------------------------------------------------------------
// POST /api/denuncias  (PÚBLICO — qualquer aluno pode enviar)
// --------------------------------------------------------------
router.post('/', upload.array('arquivos', 5), async (req, res) => {
  const {
    tipo_ocorrencia,
    local_ocorrencia,
    data_ocorrencia,
    horario_ocorrencia,
    turma,
    descricao,
    vitima,
    praticante,
    existem_testemunhas,
    testemunhas,
    frequencia,
    informacoes_extra,
  } = req.body;

  if (!tipo_ocorrencia || !local_ocorrencia || !descricao) {
    return res.status(400).json({ erro: 'Preencha os campos obrigatórios do formulário.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let codigo;
    let tentativas = 0;
    while (true) {
      codigo = gerarCodigo();
      const existe = await client.query('SELECT 1 FROM denuncias WHERE codigo = $1', [codigo]);
      if (existe.rowCount === 0) break;
      tentativas += 1;
      if (tentativas > 10) throw new Error('Não foi possível gerar um código único.');
    }

    const insertDenuncia = await client.query(
      `INSERT INTO denuncias
        (codigo, tipo_ocorrencia, local_ocorrencia, data_ocorrencia, horario_ocorrencia, turma,
         descricao, vitima, praticante, existem_testemunhas, testemunhas, frequencia,
         informacoes_extra, ip_hash, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING id, codigo`,
      [
        codigo,
        tipo_ocorrencia,
        local_ocorrencia,
        data_ocorrencia || null,
        horario_ocorrencia || null,
        turma || null,
        descricao,
        vitima || null,
        praticante || null,
        existem_testemunhas === 'true' || existem_testemunhas === true,
        testemunhas || null,
        frequencia || 'nao_sei',
        informacoes_extra || null,
        hashIp(req.ip),
        (req.headers['user-agent'] || '').slice(0, 255),
      ]
    );

    const denunciaId = insertDenuncia.rows[0].id;

    if (req.files && req.files.length > 0) {
      for (const arquivo of req.files) {
        await client.query(
          `INSERT INTO arquivos (denuncia_id, nome_original, nome_arquivo, tipo_mime)
           VALUES ($1,$2,$3,$4)`,
          [denunciaId, arquivo.originalname, arquivo.filename, arquivo.mimetype]
        );
      }
    }

    await client.query('COMMIT');
    res.status(201).json({ codigo });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ erro: 'Erro ao registrar a denúncia. Tente novamente.' });
  } finally {
    client.release();
  }
});

// --------------------------------------------------------------
// GET /api/denuncias/codigo/:codigo  (PÚBLICO — consulta de status)
// --------------------------------------------------------------
router.get('/codigo/:codigo', async (req, res) => {
  const { codigo } = req.params;
  try {
    const { rows } = await pool.query(
      'SELECT codigo, status, tipo_ocorrencia, criado_em FROM denuncias WHERE codigo = $1',
      [codigo.toUpperCase().trim()]
    );
    if (rows.length === 0) {
      return res.status(404).json({ erro: 'Código não encontrado.' });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao consultar a denúncia.' });
  }
});

// ================================================================
// Rotas abaixo são PROTEGIDAS — exigem login da direção (token JWT)
// ================================================================
router.use(autenticar);

// GET /api/denuncias  — lista resumida para o painel
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, codigo, tipo_ocorrencia, local_ocorrencia, data_ocorrencia, status, criado_em
       FROM denuncias
       ORDER BY criado_em DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao listar denúncias.' });
  }
});

// GET /api/denuncias/:id — ficha completa de uma denúncia
router.get('/:id', async (req, res) => {
  try {
    const denunciaResult = await pool.query('SELECT * FROM denuncias WHERE id = $1', [req.params.id]);
    if (denunciaResult.rows.length === 0) {
      return res.status(404).json({ erro: 'Denúncia não encontrada.' });
    }

    const arquivosResult = await pool.query(
      'SELECT id, nome_original, nome_arquivo, tipo_mime FROM arquivos WHERE denuncia_id = $1',
      [req.params.id]
    );

    res.json({ ...denunciaResult.rows[0], arquivos: arquivosResult.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao buscar a denúncia.' });
  }
});

// PATCH /api/denuncias/:id — atualizar status e/ou observações internas
router.patch('/:id', async (req, res) => {
  const { status, observacoes_internas } = req.body;
  const statusValidos = ['nova', 'em_analise', 'em_andamento', 'concluida', 'arquivada'];

  if (status && !statusValidos.includes(status)) {
    return res.status(400).json({ erro: 'Status inválido.' });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE denuncias
       SET status = COALESCE($1, status),
           observacoes_internas = COALESCE($2, observacoes_internas)
       WHERE id = $3
       RETURNING id, codigo, status, observacoes_internas`,
      [status || null, observacoes_internas ?? null, req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ erro: 'Denúncia não encontrada.' });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao atualizar a denúncia.' });
  }
});

// DELETE /api/denuncias/:id — apaga a denúncia (somente admin)
router.delete('/:id', exigirRole('admin'), async (req, res) => {
  try {
    await apagarArquivosDoDisco([req.params.id]);

    const { rowCount } = await pool.query('DELETE FROM denuncias WHERE id = $1', [req.params.id]);

    if (rowCount === 0) {
      return res.status(404).json({ erro: 'Denúncia não encontrada.' });
    }

    res.json({ sucesso: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao apagar a denúncia.' });
  }
});

// Exportado à parte para ser reaproveitado pela limpeza automática (ver server.js)
router.apagarArquivosDoDisco = apagarArquivosDoDisco;

module.exports = router;