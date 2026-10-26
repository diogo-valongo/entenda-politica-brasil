-- Esquema inicial do Entenda Política Brasil.
-- Ideia central: Pessoa, Cargo e Mandato são separados. O cargo é um nó fixo
-- da hierarquia; o mandato liga uma pessoa a um cargo por um período.
-- Toda tabela de fato aponta para uma fonte (proveniência).

CREATE TYPE esfera AS ENUM ('federal', 'estadual', 'municipal');
CREATE TYPE poder AS ENUM ('executivo', 'legislativo', 'judiciario', 'controle');

-- Proveniência: cada coleta bruta guardada vira uma linha aqui.
CREATE TABLE fonte (
    id           bigserial PRIMARY KEY,
    orgao        text        NOT NULL,          -- ex.: 'camara', 'senado', 'tse'
    url          text        NOT NULL,
    coletado_em  timestamptz NOT NULL,
    sha256       char(64)    NOT NULL,
    caminho_bruto text       NOT NULL,          -- onde o arquivo original está guardado
    UNIQUE (sha256, url)
);

CREATE TABLE pessoa (
    id              bigserial PRIMARY KEY,
    slug            text UNIQUE NOT NULL,
    nome_civil      text,
    nome_publico    text NOT NULL,
    data_nascimento date,
    uf_nascimento   char(2),
    url_foto        text,
    -- ids nas fontes: {"camara": 204554, "senado": 5672, "tse": "..."}
    ids_externos    jsonb NOT NULL DEFAULT '{}'::jsonb,
    atualizado_em   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pessoa_ids_externos_idx ON pessoa USING gin (ids_externos);

CREATE TABLE partido (
    id     bigserial PRIMARY KEY,
    sigla  text UNIQUE NOT NULL,
    nome   text
);

CREATE TABLE filiacao (
    id          bigserial PRIMARY KEY,
    pessoa_id   bigint NOT NULL REFERENCES pessoa(id),
    partido_id  bigint NOT NULL REFERENCES partido(id),
    inicio      date,
    fim         date,
    fonte_id    bigint REFERENCES fonte(id)
);

-- Órgãos formam uma árvore (ministério > secretaria; Câmara > comissão).
CREATE TABLE orgao (
    id         bigserial PRIMARY KEY,
    nome       text NOT NULL,
    sigla      text,
    esfera     esfera NOT NULL,
    poder      poder  NOT NULL,
    uf         char(2),                          -- nulo na esfera federal
    pai_id     bigint REFERENCES orgao(id),
    ids_externos jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE cargo (
    id         bigserial PRIMARY KEY,
    orgao_id   bigint NOT NULL REFERENCES orgao(id),
    nome       text NOT NULL,                    -- ex.: 'Deputado Federal'
    uf         char(2),                          -- representação, quando houver
    eletivo    boolean NOT NULL DEFAULT false,
    superior_id bigint REFERENCES cargo(id),     -- hierarquia entre cargos
    UNIQUE (orgao_id, nome, uf)
);

CREATE TABLE mandato (
    id          bigserial PRIMARY KEY,
    pessoa_id   bigint NOT NULL REFERENCES pessoa(id),
    cargo_id    bigint NOT NULL REFERENCES cargo(id),
    inicio      date NOT NULL,
    fim         date,                            -- nulo enquanto em exercício
    condicao    text,                            -- titular, suplente, eleito (antes da posse)
    partido_id  bigint REFERENCES partido(id),   -- partido no início do mandato
    fonte_id    bigint REFERENCES fonte(id),
    UNIQUE (pessoa_id, cargo_id, inicio)
);

CREATE TABLE remuneracao (
    id           bigserial PRIMARY KEY,
    mandato_id   bigint NOT NULL REFERENCES mandato(id),
    competencia  date NOT NULL,                  -- primeiro dia do mês
    tipo         text NOT NULL CHECK (tipo IN ('subsidio', 'remuneracao_bruta', 'remuneracao_liquida')),
    valor        numeric(14,2) NOT NULL,
    fonte_id     bigint REFERENCES fonte(id)
);

-- Cota parlamentar, verba de gabinete e outros gastos do mandato.
CREATE TABLE despesa (
    id             bigserial PRIMARY KEY,
    mandato_id     bigint NOT NULL REFERENCES mandato(id),
    categoria      text NOT NULL,                -- ex.: 'ceap', 'verba_gabinete'
    tipo           text,
    data           date,
    valor          numeric(14,2) NOT NULL,
    fornecedor     text,
    fornecedor_doc text,
    url_documento  text,
    id_externo     text,
    fonte_id       bigint REFERENCES fonte(id),
    UNIQUE (categoria, id_externo)
);

CREATE TABLE candidatura (
    id            bigserial PRIMARY KEY,
    pessoa_id     bigint NOT NULL REFERENCES pessoa(id),
    ano_eleicao   smallint NOT NULL,
    cargo_disputado text NOT NULL,
    uf            char(2),
    partido_id    bigint REFERENCES partido(id),
    situacao      text,                          -- eleito, não eleito, suplente, indeferido
    id_tse        text,
    fonte_id      bigint REFERENCES fonte(id)
);

CREATE TABLE bem_declarado (
    id              bigserial PRIMARY KEY,
    candidatura_id  bigint NOT NULL REFERENCES candidatura(id),
    tipo            text,
    descricao       text,
    valor           numeric(16,2),
    fonte_id        bigint REFERENCES fonte(id)
);

CREATE TABLE receita_campanha (
    id              bigserial PRIMARY KEY,
    candidatura_id  bigint NOT NULL REFERENCES candidatura(id),
    doador          text,
    doador_doc      text,
    origem          text,                        -- pessoa física, fundo partidário, FEFC...
    valor           numeric(16,2) NOT NULL,
    fonte_id        bigint REFERENCES fonte(id)
);

-- Proposições: PECs, leis e projetos estruturais/orçamentários.
CREATE TABLE proposicao (
    id            bigserial PRIMARY KEY,
    casa_origem   text NOT NULL,                 -- camara, senado, congresso, ale-sp...
    sigla_tipo    text NOT NULL,                 -- PEC, PL, PLP, MPV, PLN, PDL
    numero        integer NOT NULL,
    ano           smallint NOT NULL,
    categoria     text NOT NULL CHECK (categoria IN ('constitucional', 'legislativa', 'estrutural')),
    status_padrao text NOT NULL DEFAULT 'em_planejamento'
                  CHECK (status_padrao IN ('em_planejamento', 'em_andamento', 'concluido')),
    situacao_original text,                      -- texto da fonte, sem tradução
    ementa        text,
    resumo_simples text,
    data_apresentacao date,
    ids_externos  jsonb NOT NULL DEFAULT '{}'::jsonb,
    fonte_id      bigint REFERENCES fonte(id),
    UNIQUE (casa_origem, sigla_tipo, numero, ano)
);

CREATE TABLE autoria (
    proposicao_id bigint NOT NULL REFERENCES proposicao(id),
    pessoa_id     bigint NOT NULL REFERENCES pessoa(id),
    proponente    boolean NOT NULL DEFAULT true, -- false = coautor/apoiador formal
    ordem         smallint,
    PRIMARY KEY (proposicao_id, pessoa_id)
);

CREATE TABLE tramitacao (
    id            bigserial PRIMARY KEY,
    proposicao_id bigint NOT NULL REFERENCES proposicao(id),
    data_hora     timestamptz NOT NULL,
    orgao         text,
    descricao     text NOT NULL,
    fonte_id      bigint REFERENCES fonte(id)
);

CREATE TABLE votacao (
    id            bigserial PRIMARY KEY,
    proposicao_id bigint REFERENCES proposicao(id),
    casa          text NOT NULL,
    id_externo    text NOT NULL,
    data_hora     timestamptz,
    descricao     text,
    aprovada      boolean,
    fonte_id      bigint REFERENCES fonte(id),
    UNIQUE (casa, id_externo)
);

CREATE TABLE voto (
    votacao_id bigint NOT NULL REFERENCES votacao(id),
    pessoa_id  bigint NOT NULL REFERENCES pessoa(id),
    voto       text NOT NULL,                    -- Sim, Não, Abstenção, Obstrução, Artigo 17...
    partido_sigla text,
    PRIMARY KEY (votacao_id, pessoa_id)
);

-- Apoio/oposição derivado. O método é sempre explícito na interface.
CREATE TABLE posicionamento (
    proposicao_id bigint NOT NULL REFERENCES proposicao(id),
    pessoa_id     bigint NOT NULL REFERENCES pessoa(id),
    lado          text NOT NULL CHECK (lado IN ('apoia', 'opoe', 'neutro')),
    metodo        text NOT NULL CHECK (metodo IN ('voto_nominal', 'autoria', 'coautoria', 'orientacao_bancada', 'parecer')),
    referencia    text,                          -- id da votação, do parecer etc.
    calculado_em  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (proposicao_id, pessoa_id, metodo)
);

-- Processos e sanções só entram após revisão humana (revisado_por não nulo).
CREATE TABLE processo (
    id             bigserial PRIMARY KEY,
    tribunal       text NOT NULL,
    numero         text NOT NULL,
    classe         text,
    sigiloso       boolean NOT NULL DEFAULT false,
    url            text,
    UNIQUE (tribunal, numero)
);

CREATE TABLE parte_processo (
    processo_id     bigint NOT NULL REFERENCES processo(id),
    pessoa_id       bigint NOT NULL REFERENCES pessoa(id),
    status          text NOT NULL CHECK (status IN (
                      'investigado', 'denunciado', 'reu', 'condenado_1a_instancia',
                      'condenado_colegiado', 'condenacao_definitiva', 'absolvido', 'arquivado')),
    verificado_em   date NOT NULL,
    revisado_por    text NOT NULL,
    fonte_id        bigint REFERENCES fonte(id),
    PRIMARY KEY (processo_id, pessoa_id)
);

CREATE TABLE sancao (
    id           bigserial PRIMARY KEY,
    pessoa_id    bigint NOT NULL REFERENCES pessoa(id),
    orgao        text NOT NULL,                  -- TCU, CGU, TSE
    tipo         text NOT NULL,                  -- contas irregulares, inabilitação, inelegibilidade
    inicio       date,
    fim          date,
    descricao    text,
    revisado_por text NOT NULL,
    fonte_id     bigint REFERENCES fonte(id)
);

-- Vínculos entre pessoas. Só com documento oficial. Relações amorosas
-- estão fora do escopo por decisão editorial; casamento ou união registrada
-- entra como 'conjuge' apenas quando relevante para conflito de interesse.
CREATE TABLE vinculo (
    id                 bigserial PRIMARY KEY,
    pessoa_a_id        bigint NOT NULL REFERENCES pessoa(id),
    pessoa_b_id        bigint NOT NULL REFERENCES pessoa(id),
    tipo               text NOT NULL CHECK (tipo IN ('conjuge', 'pai_mae', 'filho_filha', 'irmao_irma', 'outro_parente')),
    nivel_verificacao  text NOT NULL CHECK (nivel_verificacao IN ('documento_oficial', 'decisao_judicial')),
    revisado_por       text NOT NULL,
    fonte_id           bigint NOT NULL REFERENCES fonte(id),
    CHECK (pessoa_a_id <> pessoa_b_id)
);
