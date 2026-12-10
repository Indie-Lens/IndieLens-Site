/**
 * seed-jogos.js
 * Popula o banco indieLens com dados de teste realistas.
 *
 * Uso:
 *   node seed-jogos.js
 *
 * Requer .env.dev configurado com as credenciais do banco.
 * Schema esperado: historico_base / id_historico (script-tabelas.sql atual).
 */

require("dotenv").config({ path: ".env.dev" });
process.env.AMBIENTE_PROCESSO = "desenvolvimento";

const db = require("./src/database/config");

// ─── Dados dos jogos ────────────────────────────────────────────────────────
// Cada jogo tem duas "semanas" de métricas (r1 = semana passada, r2 = atual).
// Isso permite que a dashboard calcule variações e tendências.
const jogos = [
    {
        id: 1, nome: "Hollow Knight: Silksong", dev: "Team Cherry",
        idade: 10, preco: 99.00, lanc: "2025-09-14",
        generos: "Metroidvania, Ação, Aventura",
        tags: "Metroidvania, Difícil, Indie, Pixel Art",
        categorias: "Um jogador",
        desc: "Explore um vasto reino em um metroidvania desafiador, com combate preciso e mundo interligado.",
        img: "../../assets/imgs/Hollow.jpg", desconto: 0,
        r1: { ccu: 395000, pos: 118000, neg: 2400,  score: 92, meta: 90, rec: 120000, conq: 60, dlc: 0, htotal: 44, hduas: 12 },
        r2: { ccu: 430000, pos: 129800, neg: 2600,  score: 94, meta: 92, rec: 131000, conq: 63, dlc: 0, htotal: 48, hduas: 20 }
    },
    {
        id: 2, nome: "Hades", dev: "Supergiant Games",
        idade: 16, preco: 44.99, lanc: "2020-09-17",
        generos: "Roguelike, Ação, RPG",
        tags: "Roguelike, Ação, Indie, História Rica",
        categorias: "Um jogador",
        desc: "Desafie o deus da morte em batalhas roguelike frenéticas com narrativa envolvente.",
        img: "../../assets/imgs/Hades.jpg", desconto: 50,
        r1: { ccu: 240000, pos: 125000, neg: 2500,  score: 93, meta: 93, rec: 118000, conq: 49, dlc: 0, htotal: 46, hduas: 10 },
        r2: { ccu: 280000, pos: 129800, neg: 2600,  score: 93, meta: 93, rec: 121000, conq: 49, dlc: 0, htotal: 48, hduas: 14 }
    },
    {
        id: 3, nome: "Stardew Valley", dev: "ConcernedApe",
        idade: 0,  preco: 24.99, lanc: "2016-02-26",
        generos: "Simulação, RPG",
        tags: "Fazenda, Simulação, Relaxante, Indie",
        categorias: "Um jogador, Multijogador",
        desc: "Gerencie sua fazenda, cultive amizades e explore masmorras em um RPG de simulação.",
        img: "../../assets/imgs/StardewValleyBanner.png", desconto: 40,
        r1: { ccu: 150000, pos: 740000, neg: 23000, score: 97, meta: 89, rec: 700000, conq: 40, dlc: 0, htotal: 125, hduas: 18 },
        r2: { ccu: 180000, pos: 756600, neg: 23400, score: 97, meta: 89, rec: 712000, conq: 40, dlc: 0, htotal: 130, hduas: 22 }
    },
    {
        id: 4, nome: "Cuphead", dev: "Studio MDHR",
        idade: 12, preco: 39.99, lanc: "2017-09-29",
        generos: "Ação, Run & Gun",
        tags: "Difícil, Ação, Arte Única, Indie",
        categorias: "Um jogador, Co-op",
        desc: "Run-and-gun com arte estilo anos 30 e chefes desafiadores.",
        img: "../../assets/imgs/Cuphead.jpg", desconto: 40,
        r1: { ccu: 85000,  pos: 90000,  neg: 6800,  score: 90, meta: 88, rec:  85000, conq: 34, dlc: 1, htotal: 15, hduas: 6 },
        r2: { ccu: 98000,  pos: 91300,  neg: 6900,  score: 90, meta: 88, rec:  86000, conq: 34, dlc: 1, htotal: 16, hduas: 9 }
    },
    {
        id: 5, nome: "Dave the Diver", dev: "MINTROCKET",
        idade: 0,  preco: 59.99, lanc: "2023-06-28",
        generos: "Aventura, Casual, RPG",
        tags: "Casual, Aventura, Culinária, Indie",
        categorias: "Um jogador",
        desc: "Mergulhe no oceano de dia e gerencie um restaurante de sushi à noite.",
        img: "../../assets/imgs/DaveTheDiver.jpg", desconto: 0,
        r1: { ccu: 130000, pos: 83000,  neg: 3400,  score: 96, meta: 90, rec:  80000, conq: 52, dlc: 0, htotal: 36, hduas: 14 },
        r2: { ccu: 150000, pos: 84900,  neg: 3500,  score: 96, meta: 90, rec:  82000, conq: 52, dlc: 0, htotal: 38, hduas: 17 }
    },
    {
        id: 6, nome: "Celeste", dev: "Maddy Makes Games",
        idade: 0,  preco: 34.99, lanc: "2018-01-25",
        generos: "Plataforma, Indie",
        tags: "Difícil, Narrativa, Plataforma, Indie",
        categorias: "Um jogador",
        desc: "Ajude Madeline a escalar uma montanha em um plataforma de precisão com narrativa emocional.",
        img: "../../assets/imgs/celeste-e1534205369647.jpg", desconto: 60,
        r1: { ccu: 7500,   pos: 100000, neg: 1000,  score: 99, meta: 92, rec:  98000, conq: 25, dlc: 0, htotal:  9, hduas:  3 },
        r2: { ccu: 8700,   pos: 101500, neg: 1000,  score: 99, meta: 92, rec:  99500, conq: 25, dlc: 0, htotal: 10, hduas:  4 }
    },
    {
        id: 7, nome: "Undertale", dev: "Toby Fox",
        idade: 10, preco: 19.99, lanc: "2015-09-15",
        generos: "RPG, Indie",
        tags: "Narrativa, RPG, Cult, Indie",
        categorias: "Um jogador",
        desc: "RPG onde cada escolha muda o jogo. Narrativa impactante e comunidade fiel.",
        img: "../../assets/imgs/tela.jpg", desconto: 0,
        r1: { ccu: 9000,   pos: 213000, neg: 4300,  score: 98, meta: 92, rec: 210000, conq: 10, dlc: 0, htotal:  8, hduas:  2 },
        r2: { ccu: 11000,  pos: 215600, neg: 4400,  score: 98, meta: 92, rec: 212000, conq: 10, dlc: 0, htotal:  8, hduas:  3 }
    },
    {
        id: 8, nome: "Dead Cells", dev: "Motion Twin",
        idade: 16, preco: 44.99, lanc: "2018-08-07",
        generos: "Roguelike, Metroidvania, Ação",
        tags: "Roguelike, Ação, Metroidvania, Difícil",
        categorias: "Um jogador",
        desc: "Metroidvania roguelike de ação frenética com progressão permanente.",
        img: "../../assets/imgs/MeninaJogando.jpg", desconto: 35,
        r1: { ccu: 68000,  pos: 134000, neg: 8600,  score: 94, meta: 89, rec: 130000, conq: 60, dlc: 4, htotal: 33, hduas: 11 },
        r2: { ccu: 76000,  pos: 136300, neg: 8700,  score: 94, meta: 89, rec: 133000, conq: 60, dlc: 4, htotal: 35, hduas: 13 }
    },
    {
        id: 9, nome: "Shovel Knight: Treasure Trove", dev: "Yacht Club Games",
        idade: 0,  preco: 29.99, lanc: "2014-06-26",
        generos: "Plataforma, Ação, Indie",
        tags: "Plataforma, Retrô, Pixel Art, Indie",
        categorias: "Um jogador, Co-op",
        desc: "Plataforma clássico com múltiplas campanhas e chefes únicos.",
        img: "../../assets/imgs/exemplo-imagem.png", desconto: 0,
        r1: { ccu: 12000,  pos: 55000,  neg: 1200,  score: 96, meta: 90, rec:  53000, conq: 80, dlc: 3, htotal: 20, hduas:  4 },
        r2: { ccu: 14500,  pos: 55800,  neg: 1220,  score: 96, meta: 90, rec:  53500, conq: 80, dlc: 3, htotal: 21, hduas:  5 }
    },
    {
        id: 10, nome: "Ori and the Blind Forest", dev: "Moon Studios",
        idade: 0,  preco: 39.99, lanc: "2015-03-11",
        generos: "Plataforma, Metroidvania",
        tags: "Beleza Visual, Plataforma, Emotivo, Indie",
        categorias: "Um jogador",
        desc: "Plataforma emotivo com visuais deslumbrantes e trilha sonora memorável.",
        img: "../../assets/imgs/exemplo-imagem.png", desconto: 20,
        r1: { ccu: 18000,  pos: 85000,  neg: 1500,  score: 95, meta: 88, rec:  83000, conq: 30, dlc: 0, htotal: 12, hduas:  5 },
        r2: { ccu: 21000,  pos: 86000,  neg: 1520,  score: 95, meta: 88, rec:  84000, conq: 30, dlc: 0, htotal: 13, hduas:  6 }
    },
    {
        id: 11, nome: "Risk of Rain 2", dev: "Hopoo Games",
        idade: 12, preco: 49.99, lanc: "2020-08-11",
        generos: "Roguelike, Ação, Shooter",
        tags: "Roguelike, Cooperativo, Difícil, Indie",
        categorias: "Um jogador, Co-op Online",
        desc: "Shooter roguelike em terceira pessoa com progressão exponencial e builds infinitas.",
        img: "../../assets/imgs/exemplo-imagem.png", desconto: 55,
        r1: { ccu: 95000,  pos: 115000, neg: 5000,  score: 95, meta: 87, rec: 112000, conq: 55, dlc: 2, htotal: 50, hduas: 16 },
        r2: { ccu: 110000, pos: 117000, neg: 5100,  score: 95, meta: 87, rec: 114000, conq: 55, dlc: 2, htotal: 52, hduas: 19 }
    },
    {
        id: 12, nome: "Terraria", dev: "Re-Logic",
        idade: 0,  preco: 19.99, lanc: "2011-05-16",
        generos: "Sandbox, Aventura, RPG",
        tags: "Sandbox, Construção, Aventura, Indie",
        categorias: "Um jogador, Multijogador",
        desc: "Explore, construa e lute em um mundo 2D gerado proceduralmente com centenas de horas de conteúdo.",
        img: "../../assets/imgs/exemplo-imagem.png", desconto: 50,
        r1: { ccu: 200000, pos: 790000, neg: 11000, score: 98, meta: 83, rec: 785000, conq: 85, dlc: 0, htotal: 180, hduas: 25 },
        r2: { ccu: 230000, pos: 798000, neg: 11200, score: 98, meta: 83, rec: 792000, conq: 85, dlc: 0, htotal: 185, hduas: 30 }
    }
];

// ─── Helpers ────────────────────────────────────────────────────────────────
function taxa(pos, neg) {
    const total = pos + neg;
    return total === 0 ? null : Math.round((pos / total) * 10000) / 100;
}

// ─── Seed ───────────────────────────────────────────────────────────────────
async function run() {
    console.log("─── IndieLens Seed ───────────────────────────────────────");

    // 1. Limpa as tabelas filhas antes das pai (respeita FK)
    console.log("Limpando tabelas...");
    await db.executar("SET FOREIGN_KEY_CHECKS = 0;");
    for (const t of [
        "analise_jogo", "jogo_metricas", "jogo_detalhes",
        "jogo_auxiliar", "jogo_midia", "jogo_playtime",
        "jogo_suporte", "jogo_main", "historico_base"
    ]) {
        await db.executar(`DELETE FROM ${t};`);
    }
    await db.executar("SET FOREIGN_KEY_CHECKS = 1;");

    // 2. Dois históricos: semana passada (1) e semana atual (2)
    console.log("Inserindo históricos...");
    await db.executar(`
        INSERT INTO historico_base (id_historico, data_registro, data_metrica, status_registro)
        VALUES
            (1, NOW() - INTERVAL 7 DAY, CURDATE() - INTERVAL 7 DAY, 1),
            (2, NOW(),                  CURDATE(),                   1);
    `);

    // 3. Insere cada jogo em cada histórico
    console.log(`Inserindo ${jogos.length} jogos × 2 históricos...`);
    for (const j of jogos) {
        for (const reg of [1, 2]) {
            const m = reg === 1 ? j.r1 : j.r2;

            await db.executar(
                `INSERT INTO jogo_main
                    (id_jogo, id_historico, nome, desenvolvedor, idade_minima,
                     proprietarios_estimados, preco, data_lancamento)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
                [j.id, reg, j.nome, j.dev, j.idade, m.ccu * 10, j.preco, j.lanc]
            );

            await db.executar(
                `INSERT INTO jogo_metricas
                    (id_jogo, id_historico, peak_CCU, avaliacoes_positivas, avaliacoes_negativas,
                     taxa_aprovacao, nota_metacritic, nota_score,
                     qtd_dlc, qtd_conquistas, qtd_recomendacoes)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
                [j.id, reg, m.ccu, m.pos, m.neg,
                 taxa(m.pos, m.neg), m.meta, m.score,
                 m.dlc, m.conq, m.rec]
            );

            await db.executar(
                `INSERT INTO jogo_detalhes
                    (id_historico, id_jogo, tags, generos, descricao, categorias, publicante)
                 VALUES (?, ?, ?, ?, ?, ?, ?);`,
                [reg, j.id, j.tags, j.generos, j.desc, j.categorias, j.dev]
            );

            await db.executar(
                `INSERT INTO jogo_auxiliar
                    (id_jogo, id_historico, url_suporte, site_oficial, desconto_pct)
                 VALUES (?, ?, ?, ?, ?);`,
                [j.id, reg, null, null, reg === 2 ? j.desconto : 0]
            );

            await db.executar(
                `INSERT INTO jogo_midia
                    (id_jogo, id_historico, imagem_cabecalho)
                 VALUES (?, ?, ?);`,
                [j.id, reg, j.img]
            );

            await db.executar(
                `INSERT INTO jogo_playtime
                    (id_jogo, id_historico, media_horas_total, mediana_horas_total,
                     media_horas_duas_semanas, mediana_horas_duas_semanas)
                 VALUES (?, ?, ?, ?, ?, ?);`,
                [j.id, reg, m.htotal, Math.round(m.htotal * 0.75),
                 m.hduas, Math.round(m.hduas * 0.75)]
            );
        }
    }

    // 4. Resumo
    const [{ n }] = await db.executar("SELECT COUNT(*) AS n FROM jogo_main;");
    console.log(`\n✔  ${jogos.length} jogos × 2 históricos = ${n} linhas em jogo_main`);
    console.log("✔  Histórico atual: id_historico = 2");
    console.log("─────────────────────────────────────────────────────────\n");
    process.exit(0);
}

run().catch(e => {
    console.error("\n✖  ERRO:", e.sqlMessage || e.message || e);
    process.exit(1);
});
