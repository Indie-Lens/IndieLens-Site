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
  INDEX idx_jogo_main_hist_preco (id_historico, preco, id_jogo),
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
  INDEX idx_jogo_metricas_hist_jogo (id_historico, id_jogo),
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
  ja_transmitido TINYINT(1) NOT NULL DEFAULT 0,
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
(1, 'LEAD', "Vinicius Menezes", "Dev@Teste.com", "123"),
(2, 'STREAMER', "Thiago Fernandes", "indielens.inc@gmail.com", "123"),
(3, 'STREAMER', "Lucas Andrade", "lucas.plays@indielens.mock", "123"),
(4, 'STREAMER', "Marina Costa", "marina.pixel@indielens.mock", "123"),
(5, 'STREAMER', "Rafael Nogueira", "rafa.souls@indielens.mock", "123"),
(6, 'STREAMER', "Beatriz Lima", "bia.cozy@indielens.mock", "123"),
(7, 'STREAMER', "Thiago Rocha", "thiago.strat@indielens.mock", "123"),
(8, 'STREAMER', "Camila Ferreira", "camila.horror@indielens.mock", "123");

INSERT INTO corporacao (id_usuario, nome_studio, url_studio, tipo_jogo) VALUES
(1, "Studio Teste", "studioteste.com", "Action");

INSERT INTO streamer (id_streamer, id_usuario, nickname, nome_twitch, url_canal) VALUES
(1, 2, "StreamerTeste", "StreamerTeste", "twitch.tv/streamerteste"),
(2, 3, "LucasPlays", "lucasplays_tv", "twitch.tv/lucasplays_tv"),
(3, 4, "MarinaPixel", "marinapixel", "twitch.tv/marinapixel"),
(4, 5, "RafaSouls", "rafasouls", "twitch.tv/rafasouls"),
(5, 6, "BiaCozy", "biacozy", "twitch.tv/biacozy"),
(6, 7, "ThiagoStrat", "thiagostrat", "twitch.tv/thiagostrat"),
(7, 8, "CamilaHorror", "camilahorror", "twitch.tv/camilahorror");

INSERT INTO configuracao (id_usuario, base_atualizada, promo, lancamento, trends) VALUES
(1, 1, 1, 1, 1),
(2, 1, 1, 1, 1),
(3, 1, 1, 1, 1),
(4, 1, 1, 1, 1),
(5, 1, 1, 1, 1),
(6, 1, 1, 1, 1),
(7, 1, 1, 1, 1),
(8, 1, 1, 1, 1);

-- Dados mocados para popular a média dos streamers no gráfico "Seu perfil de jogos"
INSERT INTO avaliacao_jogo (id_streamer, id_jogo, curtido, lista_desejos, ja_transmitido, nota_pessoal) VALUES
(2, 1145360, 1, 0, 1, "Ótimo ritmo para live com o chat"),
(2, 588650, 1, 0, 1, "Runs rápidas e desafiadoras"),
(2, 1794680, 1, 0, 0, "Bom para fechar a transmissão"),
(2, 1145350, 1, 1, 0, "Acompanhando novidades da sequência"),
(3, 367520, 1, 0, 1, "Exploração incrível"),
(3, 504230, 1, 0, 1, "Plataforma de precisão muito boa"),
(3, 268910, 1, 0, 0, "Visual clássico e chefes difíceis"),
(4, 1245620, 1, 0, 1, "Maratona de chefes"),
(4, 367520, 1, 0, 1, "Panteão em live"),
(4, 250900, 1, 0, 0, "Build aleatória a cada run"),
(5, 413150, 1, 0, 1, "Live relaxante com a comunidade"),
(5, 105600, 1, 0, 1, "Série coop com seguidores"),
(5, 892970, 1, 1, 0, "Construção de base em grupo"),
(6, 2379780, 1, 0, 1, "Chat adora dar call nas cartas"),
(6, 646570, 1, 0, 1, "Estratégia por turnos"),
(6, 1086940, 1, 0, 0, "Campanha longa de RPG"),
(7, 1966720, 1, 0, 1, "Sustos e coop engraçado"),
(7, 1623730, 1, 0, 1, "Exploração e sobrevivência"),
(7, 1091500, 1, 0, 0, "RPG de mundo aberto");

INSERT INTO live (
    id_streamer, nome_jogo, categoria, titulo_live, descricao,
    data_live, hora_inicio, hora_termino, duracao,
    media_espectadores, pico_espectadores, visualizacoes_totais, novos_seguidores,
    nota_avaliacao, engajamento_chat, ponto_alto, ponto_melhoria, data_registro
) VALUES
(2, "Hades", "Indie, Roguelike", "Tentando escapar do submundo", "Run focada em armas novas", "2026-11-10", "19:00:00", "22:00:00", "03:00", 140, 210, 1250, 18, 5, "Alto", "Derrotar o chefe final ao vivo", "Ajustar áudio do microfone", CURRENT_TIMESTAMP),
(2, "Dead Cells", "Indie, Roguelike", "5BC sem tomar dano", "Desafio sugerido pelo chat", "2026-11-14", "20:00:00", "22:30:00", "02:30", 155, 230, 1410, 22, 5, "Alto", "Build de tática absurda", "Fazer menos pausas entre runs", CURRENT_TIMESTAMP),
(3, "Hollow Knight", "Indie, Metroidvania", "Explorando Hallownest 112%", "Busca pelos últimos amuletos", "2026-11-11", "18:30:00", "21:30:00", "03:00", 180, 265, 1620, 25, 5, "Alto", "Luta contra a Radiância", "Melhorar iluminação da webcam", CURRENT_TIMESTAMP),
(3, "Celeste", "Indie, Plataforma, Precision", "Capítulos B-Side em live", "Superando fases difíceis com o chat", "2026-11-16", "19:00:00", "21:00:00", "02:00", 165, 220, 1180, 15, 4, "Médio", "Passar do capítulo 7B", "Reduzir atraso nas respostas do chat", CURRENT_TIMESTAMP),
(4, "ELDEN RING", "RPG, Souls-like", "Chefes sem invocação", "Sequência de batalhas difíceis", "2026-11-12", "21:00:00", "00:30:00", "03:30", 310, 480, 3200, 44, 5, "Alto", "Vitória na primeira tentativa da fase 2", "Organizar melhor os clipes", CURRENT_TIMESTAMP),
(4, "The Binding of Isaac: Rebirth", "Indie, Roguelike", "Streak infinito", "Runs aleatórias com enquetes", "2026-11-18", "20:00:00", "22:30:00", "02:30", 240, 330, 2100, 27, 4, "Alto", "Sinergia rara no último andar", "Explicar mais os itens para novatos", CURRENT_TIMESTAMP),
(5, "Stardew Valley", "Indie, Simulação", "Ano 3 na fazenda comunitária", "Organizando plantações e pesca", "2026-11-13", "15:00:00", "18:00:00", "03:00", 120, 175, 980, 19, 5, "Alto", "Conversas e dicas com o chat", "Aumentar ritmo no meio da live", CURRENT_TIMESTAMP),
(5, "Terraria", "Indie, Aventura", "Construindo base no modo mestre", "Coop com inscritos do canal", "2026-11-19", "16:00:00", "19:00:00", "03:00", 135, 190, 1120, 16, 4, "Médio", "Invasão vencida em equipe", "Definir regras do servidor antes", CURRENT_TIMESTAMP),
(6, "Balatro", "Indie, Estratégia, Roguelike", "Subindo apostas no baralho", "Montando combos multiplicadores", "2026-11-15", "19:30:00", "22:00:00", "02:30", 205, 290, 1790, 31, 5, "Alto", "Combo recorde de fichas", "Mostrar histórico de cartas na tela", CURRENT_TIMESTAMP),
(6, "Slay the Spire", "Indie, Estratégia, Roguelike", "Ascensão 20 com Silent", "Analisando cada escolha de carta", "2026-11-20", "19:00:00", "21:30:00", "02:30", 175, 245, 1490, 20, 5, "Médio", "Vitória contra o Coração", "Melhorar transição entre cenas", CURRENT_TIMESTAMP),
(7, "Lethal Company", "Indie, Terror", "Quota impossível com o squad", "Coop de terror e muita resenha", "2026-11-17", "22:00:00", "01:00:00", "03:00", 280, 410, 2750, 39, 5, "Alto", "Fuga no último segundo da nave", "Balancear volume do Discord", CURRENT_TIMESTAMP),
(7, "Palworld", "Aventura, RPG", "Explorando novas ilhas", "Capturas e construção de base", "2026-11-21", "20:00:00", "23:00:00", "03:00", 220, 305, 1980, 24, 4, "Médio", "Chefe de torre derrotado", "Reduzir queda de FPS em combate", CURRENT_TIMESTAMP);

INSERT INTO notificacao (id_usuario, id_jogo, tipo, titulo, mensagem) VALUES
(NULL, NULL, 'GLOBAL', 'Atualização da base de dados!', 'Nossa base de dados foi atualizada! confira seus interesses!'),
(2, NULL, 'INDIVIDUAL', 'Bem vindo a Indie Lens!', 'Seja muito bem vindo a indieLens! agradecemos por criar sua conta!');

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
    'Jogos novos disponíveis!',
    'Novos jogos foram adicionada à base de dados.');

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

-- CASO DE ALGUM BO
-- DROP DATABASE indieLens;
