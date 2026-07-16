-- ============================================================
-- Schema do banco de dados: Sistema Anônimo de Denúncias Escolares
-- Execute este arquivo no pgAdmin4 (Query Tool) dentro do banco
-- que você criar para o projeto (ex: "denuncia_escolar").
-- ============================================================

-- Extensão usada para gerar UUIDs (identificadores únicos)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- --------------------------------------------------------------
-- Tabela de usuários (direção, coordenação, professores)
-- Alunos NÃO têm conta — eles não passam por esta tabela.
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome          VARCHAR(150) NOT NULL,
    email         VARCHAR(150) NOT NULL UNIQUE,
    senha_hash    VARCHAR(255) NOT NULL,
    role          VARCHAR(20)  NOT NULL DEFAULT 'professor'
                  CHECK (role IN ('admin', 'coordenacao', 'professor')),
    criado_em     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- --------------------------------------------------------------
-- Tabela principal de denúncias
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS denuncias (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    codigo                VARCHAR(12) NOT NULL UNIQUE, -- código de acompanhamento (ex: A7K9XQ2)

    tipo_ocorrencia       VARCHAR(50) NOT NULL,
    local_ocorrencia      VARCHAR(50) NOT NULL,
    data_ocorrencia       DATE,
    horario_ocorrencia    VARCHAR(50),
    turma                 VARCHAR(50),

    descricao             TEXT NOT NULL,
    vitima                TEXT,
    praticante            TEXT,

    existem_testemunhas   BOOLEAN NOT NULL DEFAULT false,
    testemunhas           TEXT,

    frequencia            VARCHAR(30) NOT NULL DEFAULT 'nao_sei'
                           CHECK (frequencia IN ('primeira_vez', 'ja_aconteceu', 'nao_sei')),

    informacoes_extra     TEXT,

    status                VARCHAR(20) NOT NULL DEFAULT 'nova'
                           CHECK (status IN ('nova', 'em_analise', 'em_andamento', 'concluida', 'arquivada')),
    observacoes_internas  TEXT, -- visível apenas para a direção

    -- Dados técnicos mínimos, apenas para conter abuso do sistema.
    -- NUNCA armazenar nome, e-mail ou telefone do denunciante aqui.
    ip_hash               VARCHAR(64),
    user_agent            VARCHAR(255),

    criado_em             TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_denuncias_codigo ON denuncias (codigo);
CREATE INDEX IF NOT EXISTS idx_denuncias_status ON denuncias (status);

-- --------------------------------------------------------------
-- Arquivos anexados a uma denúncia (fotos, prints, vídeos)
-- --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS arquivos (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    denuncia_id   UUID NOT NULL REFERENCES denuncias(id) ON DELETE CASCADE,
    nome_original VARCHAR(255) NOT NULL,
    nome_arquivo  VARCHAR(255) NOT NULL, -- nome salvo no servidor
    tipo_mime     VARCHAR(100),
    criado_em     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- --------------------------------------------------------------
-- Trigger para manter "atualizado_em" sempre correto
-- --------------------------------------------------------------
CREATE OR REPLACE FUNCTION atualizar_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.atualizado_em = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_denuncias_atualizado ON denuncias;
CREATE TRIGGER trg_denuncias_atualizado
    BEFORE UPDATE ON denuncias
    FOR EACH ROW
    EXECUTE FUNCTION atualizar_timestamp();
