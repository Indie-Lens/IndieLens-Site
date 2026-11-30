CREATE DATABASE IF NOT EXISTS indieLens;
USE indieLens;

-- Usuario
CREATE TABLE IF NOT EXISTS usuario (
  id_usuario INT AUTO_INCREMENT PRIMARY KEY NOT NULL,
  tipo_usuario ENUM('STREAMER', 'LEAD') NOT NULL,
  nome VARCHAR(50) NULL,
  email VARCHAR(100) NULL,
  senha VARCHAR(45) NULL
);

-- Configuracao
CREATE TABLE IF NOT EXISTS configuracao (
  id_configuracao INT AUTO_INCREMENT PRIMARY KEY NOT NULL,
  id_usuario INT NOT NULL,
  base_atualizada TINYINT(1) NOT NULL DEFAULT 1,
  promo TINYINT(1) NOT NULL DEFAULT 1,
  lancamento TINYINT(1) NOT NULL DEFAULT 1,
  trends TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT uq_configuracao_usuario
    UNIQUE (id_usuario),
  CONSTRAINT fk_configuracao_usuario
    FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario)
);

-- Sessao Usuario
CREATE TABLE IF NOT EXISTS sessao_usuario (
  id_sessao INT NOT NULL AUTO_INCREMENT,
  id_usuario INT NOT NULL,
  inicio_sessao DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
  fim_sessao DATETIME NULL,
  PRIMARY KEY (id_sessao, id_usuario),
  CONSTRAINT fk_sessao_usuario_usuario1
    FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario)
);

-- Log Usuario
CREATE TABLE IF NOT EXISTS log_usuario (
  id_log INT PRIMARY KEY NOT NULL AUTO_INCREMENT,
  id_sessao INT NOT NULL,
  id_usuario INT NOT NULL,
  tipo_evento VARCHAR(50) NULL,
  data_log DATETIME NULL,
  descricao_evento VARCHAR(200) NULL,
  CONSTRAINT fk_log_usuario_sessao_usuario1
    FOREIGN KEY (id_sessao, id_usuario)
    REFERENCES sessao_usuario (id_sessao, id_usuario)
);

-- Projeto Simulacao
CREATE TABLE IF NOT EXISTS projeto_simulacao (
  id_simulacao INT PRIMARY KEY NOT NULL AUTO_INCREMENT,
  id_usuario INT NOT NULL,
  tags VARCHAR(100) NULL,
  generos VARCHAR(100) NULL,
  nome_projeto VARCHAR(100) NOT NULL,
  data_lancamento DATE NOT NULL,
  preco_estimado DECIMAL(8,2) NOT NULL,
  preco_sugerido DECIMAL(8,2) NULL,
  score_viabilidade DECIMAL(5,2) NULL,
  score_concorrencia DECIMAL(5,2) NULL,
  data_simulacao DATETIME NULL,
  CONSTRAINT fk_projeto_simulacao_usuario1
    FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario)
);

CREATE TABLE IF NOT EXISTS historico_base (
  id_historico INT PRIMARY KEY NOT NULL AUTO_INCREMENT,
  data_registro DATETIME NULL,
  data_metrica DATE NULL,
  status_registro TINYINT NULL
);

-- Jogo Main
CREATE TABLE IF NOT EXISTS jogo_main (
  id_jogo_rastreavel INT NOT NULL AUTO_INCREMENT,
  id_jogo INT NOT NULL,
  id_historico INT NOT NULL,
  nome TEXT NULL,
  desenvolvedor TEXT NULL,
  idade_minima INT NULL,
  proprietarios_estimados INT NULL,
  preco DECIMAL(8,2) NULL,
  data_lancamento DATE NULL,
  PRIMARY KEY (id_jogo_rastreavel, id_jogo, id_historico),
  CONSTRAINT uq_jogo_main_jogo_historico
    UNIQUE (id_jogo, id_historico),
  CONSTRAINT fk_jogo_main_historico_base1
    FOREIGN KEY (id_historico)
    REFERENCES historico_base (id_historico)
);

-- Notificações
CREATE TABLE IF NOT EXISTS notificacao (
    id_notificacao INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NULL,
    id_jogo INT NULL, 
    tipo VARCHAR(30) NOT NULL,
    titulo VARCHAR(100) NOT NULL,
    mensagem VARCHAR(255) NOT NULL,
    data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    lida TINYINT(1) NOT NULL DEFAULT 0,
    data_leitura DATETIME NULL,

    CONSTRAINT fk_notificacao_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES usuario (id_usuario)
);

-- Jogo Suporte
CREATE TABLE IF NOT EXISTS jogo_suporte (
  id_jogo INT NOT NULL,
  id_historico INT NOT NULL,
  suporte_MAC TINYINT NULL,
  suporte_linux TINYINT NULL,
  suporte_windows TINYINT NULL,
  idiomas_suportados TEXT NULL,
  idiomas_suportados_audio TEXT NULL,
  PRIMARY KEY (id_jogo, id_historico),
  CONSTRAINT fk_jogo_suporte_jogo_main1
    FOREIGN KEY (id_jogo, id_historico)
    REFERENCES jogo_main (id_jogo, id_historico)
);

-- Jogo Metricas
CREATE TABLE IF NOT EXISTS jogo_metricas (
  id_jogo INT NOT NULL,
  id_historico INT NOT NULL,
  peak_CCU INT NULL,
  avaliacoes_positivas INT NULL,
  avaliacoes_negativas INT NULL,
  taxa_aprovacao DECIMAL(5,2) NULL,
  nota_metacritic DECIMAL(5,2) NULL,
  nota_usuarios DECIMAL(5,2) NULL,
  qtd_dlc INT NULL,
  qtd_recomendacoes INT NULL,
  qtd_conquistas INT NULL,
  nota_score INT NULL,
  PRIMARY KEY (id_jogo, id_historico),
  CONSTRAINT fk_jogo_metricas_jogo_main1
    FOREIGN KEY (id_jogo, id_historico)
    REFERENCES jogo_main (id_jogo, id_historico)
);

-- Jogo Playtime
CREATE TABLE IF NOT EXISTS jogo_playtime (
  id_jogo INT NOT NULL,
  id_historico INT NOT NULL,
  media_horas_total INT NULL,
  mediana_horas_total INT NULL,
  media_horas_duas_semanas INT NULL,
  mediana_horas_duas_semanas INT NULL,
  PRIMARY KEY (id_jogo, id_historico),
  CONSTRAINT fk_jogo_playtime_jogo_main1
    FOREIGN KEY (id_jogo, id_historico)
    REFERENCES jogo_main (id_jogo, id_historico)
);

-- Jogo Detalhes
CREATE TABLE IF NOT EXISTS jogo_detalhes (
  id_historico INT NOT NULL,
  id_jogo INT NOT NULL,
  tags TEXT NULL,
  generos TEXT NULL,
  descricao MEDIUMTEXT NULL,
  categorias TEXT NULL,
  publicante TEXT NULL,
  jogo_anotacoes TEXT NULL,
  PRIMARY KEY (id_historico, id_jogo),
  CONSTRAINT fk_jogo_detalhes_jogo_main1
    FOREIGN KEY (id_jogo, id_historico)
    REFERENCES jogo_main (id_jogo, id_historico)
);

-- Jogo Auxiliar
CREATE TABLE IF NOT EXISTS jogo_auxiliar (
  id_jogo INT NOT NULL,
  id_historico INT NOT NULL,
  url_suporte TEXT NULL,
  site_oficial TEXT NULL,
  email_suporte TEXT NULL,
  url_metacritic TEXT NULL,
  usuario_review TEXT NULL,
  desconto_pct INT NULL,
  PRIMARY KEY (id_jogo, id_historico),
  CONSTRAINT fk_jogo_auxiliar_jogo_main1
    FOREIGN KEY (id_jogo, id_historico)
    REFERENCES jogo_main (id_jogo, id_historico)
);

-- Analise Jogo
CREATE TABLE IF NOT EXISTS analise_jogo (
  id_analise INT PRIMARY KEY NOT NULL AUTO_INCREMENT,
  id_jogo INT NOT NULL,
  id_usuario INT NOT NULL,
  id_historico INT NOT NULL,
  media_CCU_concorrencia INT NULL,
  preco_media_nicho DECIMAL(8,2) NULL,
  taxa_aprovacao_nicho DECIMAL(5,2) NULL,
  diagnostico_mercado VARCHAR(100) NULL,
  data_analise DATETIME NULL,
  CONSTRAINT fk_projeto_simulacao_usuario10
    FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario),
  CONSTRAINT fk_analise_jogo_jogo_main1
    FOREIGN KEY (id_jogo, id_historico)
    REFERENCES jogo_main (id_jogo, id_historico)
);

-- Jogo Midia
CREATE TABLE IF NOT EXISTS jogo_midia (
  id_jogo INT NOT NULL,
  id_historico INT NOT NULL,
  videos_URL TEXT NULL,
  imagem_cabecalho TEXT NULL,
  capturas_tela_URL TEXT NULL,
  PRIMARY KEY (id_jogo, id_historico),
  CONSTRAINT fk_jogo_midia_jogo_main1
    FOREIGN KEY (id_jogo, id_historico)
    REFERENCES jogo_main (id_jogo, id_historico)
);

-- Avaliacao Simulacao
CREATE TABLE IF NOT EXISTS avaliacao_simulacao (
  id_usuario INT NOT NULL,
  id_simulacao INT NOT NULL,
  positiva INT NULL,
  negativa INT NULL,
  comentarios VARCHAR(255) NULL,
  PRIMARY KEY (id_simulacao, id_usuario),
  CONSTRAINT fk_avaliacao_simulacao_usuario1
    FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario),
  CONSTRAINT fk_avaliacao_simulacao_projeto_simulacao1
    FOREIGN KEY (id_simulacao)
    REFERENCES projeto_simulacao (id_simulacao)
);

-- Streamer
CREATE TABLE IF NOT EXISTS streamer (
  id_streamer INT AUTO_INCREMENT PRIMARY KEY NOT NULL,
  id_usuario INT NOT NULL,
  nickname VARCHAR(50) NULL,
  nome_twitch VARCHAR(50) NULL,
  url_canal VARCHAR(255) NULL,
  CONSTRAINT uq_streamer_usuario
    UNIQUE (id_usuario),
  CONSTRAINT fk_streamer_usuario
    FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario)
);

-- Corporacao : antigo desenvolvedor, pode ser usado dps como lead, marcado la em cima
CREATE TABLE IF NOT EXISTS corporacao (
  id_corporacao INT AUTO_INCREMENT NOT NULL,
  id_usuario INT NOT NULL,
  nome_studio VARCHAR(45) NOT NULL,
  url_studio VARCHAR(245) NULL,
  tipo_jogo VARCHAR(45) NULL,
  PRIMARY KEY (id_corporacao, id_usuario),
  CONSTRAINT uq_corporacao_usuario
    UNIQUE (id_usuario),
  CONSTRAINT fk_corporacao_usuario
    FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario)
);

CREATE TABLE IF NOT EXISTS avaliacao_jogo (
  id_avaliacao INT AUTO_INCREMENT PRIMARY KEY NOT NULL,
  id_streamer INT NOT NULL,
  id_jogo INT NOT NULL,
  curtido TINYINT(1) NOT NULL DEFAULT 0,
  lista_desejos TINYINT(1) NOT NULL DEFAULT 0,
  ja_transmitido TINYINT(1) NOT NULL DEFAULT 0,
  nota_pessoal VARCHAR(500) NULL,
  data_criacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  data_atualizacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_avaliacao_streamer_jogo UNIQUE (id_streamer, id_jogo),
  CONSTRAINT fk_avaliacao_jogo_streamer
    FOREIGN KEY (id_streamer)
    REFERENCES streamer (id_streamer)
);

-- Live
CREATE TABLE IF NOT EXISTS live (
  id_live INT AUTO_INCREMENT NOT NULL,
  id_streamer INT NOT NULL,
  nome_jogo VARCHAR(100) NULL,
  categoria VARCHAR(100) NULL,
  titulo_live VARCHAR(100) NULL,
  descricao VARCHAR(500) NULL,
  data_live DATE NULL,
  hora_inicio TIME NULL,
  hora_termino TIME NULL,
  duracao VARCHAR(20) NULL,
  media_espectadores INT NULL,
  pico_espectadores INT NULL,
  visualizacoes_totais INT NULL,
  novos_seguidores INT NULL,
  nota_avaliacao INT NULL,
  engajamento_chat VARCHAR(250) NULL,
  ponto_alto VARCHAR(250) NULL,
  ponto_melhoria VARCHAR(250) NULL,
  data_registro DATETIME NULL,
  PRIMARY KEY (id_live, id_streamer),
  CONSTRAINT fk_live_streamer
    FOREIGN KEY (id_streamer)
    REFERENCES streamer (id_streamer)
);

-- Índices para consultas otimizadas em grande volume (300k+ registros)
CREATE INDEX idx_jogo_main_hist_lanc ON jogo_main (id_historico, data_lancamento);
CREATE INDEX idx_jogo_metricas_hist_ccu ON jogo_metricas (id_historico, peak_CCU);
CREATE INDEX idx_jogo_metricas_hist_score ON jogo_metricas (id_historico, nota_score, peak_CCU);
CREATE INDEX idx_jogo_auxiliar_hist_desc ON jogo_auxiliar (id_historico, desconto_pct);
CREATE INDEX idx_jogo_playtime_hist_med ON jogo_playtime (id_historico, mediana_horas_total);

-- Visualizando os dados das tabelas
SELECT * FROM usuario;
SELECT * FROM configuracao;
SELECT * FROM streamer;
SELECT * FROM corporacao;
SELECT * FROM sessao_usuario;
SELECT * FROM log_usuario;

SELECT * FROM historico_base;
SELECT * FROM jogo_main;
SELECT * FROM jogo_metricas;
SELECT * FROM jogo_suporte;
SELECT * FROM projeto_simulacao;

-- Inserindo usuarios
INSERT INTO usuario (id_usuario, tipo_usuario, nome, email, senha) VALUES
(1, 'CORPORACAO', "CorpTeste", "Dev@Teste.com", "123"),
(2, 'STREAMER', "StreamerTeste", "indielens.inc@gmail.com", "123");

INSERT INTO corporacao (id_usuario, nome_studio, url_studio, tipo_jogo) VALUES
(1, "Studio Teste", "studioteste.com", "Indie");

INSERT INTO streamer (id_usuario, nickname, nome_twitch, url_canal) VALUES
(2, "StreamerTeste", "StreamerTeste", "twitch.tv/streamerteste");

INSERT INTO configuracao (id_usuario, base_atualizada, promo, lancamento, trends) VALUES
(1, 1, 1, 1, 1),
(2, 1, 1, 1, 1);

-- Inserindo streamer de teste (id_streamer = 1).
-- O front da tela de Jogos usa id_streamer = 1 por padrão (sessionStorage.ID_STREAMER || 1),
-- e avaliacao_jogo.id_streamer tem FK para streamer.id_streamer. Sem esta linha, qualquer
-- interação (curtir, lista de desejos, já transmitido, nota) falha com ER_NO_REFERENCED_ROW_2.
INSERT INTO streamer (id_streamer, id_usuario, nickname, nome_twitch, url_canal) VALUES
(1, 4, 'StreamerTeste', 'streamerteste', 'https://twitch.tv/streamerteste');

-- Inserindo desenvolvedor de teste vinculado ao usuário DevTeste (id_usuario = 3).
INSERT INTO desenvolvedor (id_desenvolvedor, id_usuario, nome_studio, url_studio, tipo_jogo) VALUES
(1, 3, 'Studio Teste', 'https://studioteste.dev', 'Indie');

INSERT INTO notificacao (id_usuario, id_jogo, tipo, titulo, mensagem) VALUES
(NULL, NULL, 'GLOBAL', 'nova base de dados!', 'teste de atualização da base de dados foi um sucesso!'),
(1, NULL, 'INDIVIDUAL', 'Notificação individual de teste', 'O teste da notificação individual foi um sucesso!');

-- VERIFICANDO SE O JOGO EXISTEs
SELECT COUNT(*) AS quantidade
FROM jogo_main
WHERE id_jogo = 100;

-- INSERINDO NOTIFICAÇÃO
INSERT INTO notificacao (
    id_usuario,
    id_jogo,
    tipo,
    titulo,
    mensagem )
VALUES (
    1,
    1,
    'JOGO_NOVO',
    'Novo jogo disponível!',
    'Um novo jogo foi adicionado à plataforma.');

-- MARCANDO UMA NOTIFICAÇÃO COMO LIDA
UPDATE notificacao
SET
    lida = 1,
    data_leitura = CURRENT_TIMESTAMP
WHERE id_notificacao = 1
  AND id_usuario = 1;
  
-- SELECIONANDO QUANTIDADE DE NOTIFICACOES NAO LIDAS (USAR NO CONTADOR)
SELECT COUNT(*) AS total_notificacoes
FROM notificacao
WHERE id_usuario = 1
  AND lida = 0;
  
-- APAGANDO TODAS AS NOTIFICAÇÕES DO USUÁRIO 
DELETE FROM notificacao
WHERE id_usuario = 1;

-- CASO DE ALGUM BO
-- DROP DATABASE indieLens;
