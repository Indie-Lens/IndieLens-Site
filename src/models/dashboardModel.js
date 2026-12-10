const database = require("../database/config");
const {
    construirCondicaoGenero,
    obterSinonimosGenero,
    generoCorresponde
} = require("../utils/generosHelper");

/*
 * Todas as consultas usam o histórico mais recente (idHistoricoAtual escalar),
 * já que a base atualiza semanalmente e o mesmo jogo tem vários registros.
 */

async function obterIdHistoricoAtual() {
    const linhas = await database.executar("SELECT MAX(id_historico) AS idHistoricoAtual FROM historico_base;");
    return linhas && linhas[0] ? linhas[0].idHistoricoAtual : null;
}

async function obterHistoricosReferencia() {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return { idHistoricoAtual: null, idHistoricoAnterior: null };
    }

    const linhasAnt = await database.executar(
        "SELECT MAX(id_historico) AS idHistoricoAnterior FROM historico_base WHERE id_historico < ?;",
        [idHistoricoAtual]
    );
    const idHistoricoAnterior = linhasAnt && linhasAnt[0] ? linhasAnt[0].idHistoricoAnterior : null;

    return { idHistoricoAtual, idHistoricoAnterior };
}

const REGEX_CONTEUDO_ADULTO = /(sexual content|nudity|hentai|nsfw|adult only|erotic|porn|sex scenes|sexual act|ecchi)/i;

function ehJogoSeguroParaLive(jogo) {
    if (!jogo) return false;
    if (Number(jogo.idadeMinima || 0) >= 18) return false;

    const texto = [
        jogo.nome,
        jogo.generos,
        jogo.tags,
        jogo.categorias,
        jogo.descricao
    ].filter(Boolean).join(" ");

    return !REGEX_CONTEUDO_ADULTO.test(texto);
}

async function jogoDestaque({ indice = 0, excluirId = null } = {}) {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    const instrucaoSQL = `
        SELECT
            m.id_jogo              AS idJogo,
            m.nome                 AS nome,
            m.desenvolvedor        AS desenvolvedor,
            m.idade_minima         AS idadeMinima,
            m.preco                AS preco,
            m.data_lancamento      AS dataLancamento,
            d.generos              AS generos,
            d.tags                 AS tags,
            d.categorias           AS categorias,
            d.descricao            AS descricao,
            mid.imagem_cabecalho   AS imagem,
            mt.peak_CCU            AS peakCcu,
            mt.nota_score          AS notaScore,
            mt.avaliacoes_positivas AS avaliacoesPositivas,
            mt.avaliacoes_negativas AS avaliacoesNegativas,
            a.desconto_pct         AS descontoPct
        FROM jogo_metricas mt
        JOIN jogo_main m ON m.id_jogo = mt.id_jogo AND m.id_historico = mt.id_historico
        JOIN jogo_detalhes d  ON d.id_historico = mt.id_historico AND d.id_jogo = mt.id_jogo
        LEFT JOIN jogo_midia mid ON mt.id_jogo = mid.id_jogo AND mt.id_historico = mid.id_historico
        LEFT JOIN jogo_auxiliar a ON mt.id_jogo = a.id_jogo AND mt.id_historico = a.id_historico
        WHERE mt.id_historico = ?
          AND COALESCE(m.idade_minima, 0) < 18
        ORDER BY mt.peak_CCU DESC, mt.nota_score DESC, m.id_jogo ASC
        LIMIT 120;
    `;

    const linhas = await database.executar(instrucaoSQL, [idHistoricoAtual]);
    const seguros = (linhas || []).filter(ehJogoSeguroParaLive);

    if (seguros.length === 0) {
        return [];
    }

    const relevantes = seguros.filter(
        (j) => Number(j.peakCcu || 0) > 0 && (Number(j.avaliacoesPositivas || 0) + Number(j.avaliacoesNegativas || 0)) >= 50
    );
    const pool = (relevantes.length > 0 ? relevantes : seguros).slice(0, 25);

    const idExcluirNum = Number(excluirId);
    const candidatos = (Number.isInteger(idExcluirNum) && idExcluirNum > 0 && pool.length > 1)
        ? pool.filter((j) => Number(j.idJogo) !== idExcluirNum)
        : pool;

    const indiceNum = Math.max(0, Number.parseInt(indice, 10) || 0);
    const escolhido = candidatos[indiceNum % candidatos.length];

    return escolhido ? [escolhido] : [];
}

async function obterCondicaoGenerosStreamer(idHistoricoAtual, idStreamer, idUsuario) {
    const idStreamerResolvido = await resolverIdStreamer(idStreamer, idUsuario);
    if (!idStreamerResolvido) {
        return null;
    }

    const linhasGeneros = await database.executar(
        `SELECT d.generos AS generos
         FROM avaliacao_jogo av
         JOIN jogo_detalhes d
           ON d.id_jogo = av.id_jogo AND d.id_historico = ?
         WHERE av.id_streamer = ?
           AND (av.curtido = 1 OR av.lista_desejos = 1)
           AND d.generos IS NOT NULL
           AND TRIM(d.generos) <> '';`,
        [idHistoricoAtual, idStreamerResolvido]
    );

    const generosUnicos = new Map();
    for (const row of linhasGeneros || []) {
        for (const g of extrairListaGeneros(row.generos)) {
            const chave = g.toLowerCase();
            if (!generosUnicos.has(chave)) {
                generosUnicos.set(chave, g);
            }
        }
    }

    if (generosUnicos.size === 0) {
        return null;
    }

    const filtro = construirCondicaoGenero(Array.from(generosUnicos.values()).join(", "), "d.generos");
    return filtro.sql ? filtro : null;
}

async function indicadores({ idStreamer, idUsuario } = {}) {
    const { idHistoricoAtual, idHistoricoAnterior } = await obterHistoricosReferencia();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [{ jogosEmAlta: 0, emPromocao: 0, lancamentos: 0 }];
    }

    const condicaoGenero = await obterCondicaoGenerosStreamer(idHistoricoAtual, idStreamer, idUsuario);

    const temAnterior = idHistoricoAnterior !== null && idHistoricoAnterior !== undefined;
    const sqlEmAlta = temAnterior
        ? `(SELECT COUNT(*)
            FROM jogo_playtime ptAtual
            JOIN jogo_playtime ptAnt
              ON ptAnt.id_jogo = ptAtual.id_jogo AND ptAnt.id_historico = ?
            WHERE ptAtual.id_historico = ?
              AND ptAtual.media_horas_duas_semanas IS NOT NULL
              AND ptAnt.media_horas_duas_semanas IS NOT NULL
              AND ptAtual.media_horas_duas_semanas > ptAnt.media_horas_duas_semanas)`
        : "0";

    const sqlEmPromocao = condicaoGenero
        ? `(SELECT COUNT(*)
            FROM jogo_auxiliar a
            JOIN jogo_detalhes d
              ON d.id_jogo = a.id_jogo AND d.id_historico = a.id_historico
            WHERE a.id_historico = ?
              AND a.desconto_pct > 0
              AND ${condicaoGenero.sql})`
        : "0";

    const params = [];
    if (temAnterior) {
        params.push(idHistoricoAnterior, idHistoricoAtual);
    }
    if (condicaoGenero) {
        params.push(idHistoricoAtual, ...condicaoGenero.params);
    }
    params.push(idHistoricoAtual);

    const instrucaoSQL = `
        SELECT
            ${sqlEmAlta} AS jogosEmAlta,
            ${sqlEmPromocao} AS emPromocao,
            (SELECT COUNT(*)
             FROM jogo_main m
             WHERE m.id_historico = ?
               AND m.data_lancamento BETWEEN DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY)
                                         AND DATE_ADD(DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY), INTERVAL 13 DAY)) AS lancamentos;
    `;
    return database.executar(instrucaoSQL, params);
}

async function listaEmAlta() {
    const { idHistoricoAtual, idHistoricoAnterior } = await obterHistoricosReferencia();
    if (
        idHistoricoAtual === null || idHistoricoAtual === undefined ||
        idHistoricoAnterior === null || idHistoricoAnterior === undefined
    ) {
        return [];
    }

    const instrucaoSQL = `
        SELECT
            m.id_jogo                          AS idJogo,
            m.nome                             AS nome,
            d.generos                          AS generos,
            COALESCE(mt.peak_CCU, 0)           AS peakCcu,
            ptAtual.media_horas_duas_semanas   AS horasDuasSemanasAtual,
            ptAnt.media_horas_duas_semanas     AS horasDuasSemanasAnterior,
            (ptAtual.media_horas_duas_semanas - ptAnt.media_horas_duas_semanas) AS aumentoHoras,
            mid.imagem_cabecalho               AS imagem
        FROM jogo_playtime ptAtual
        JOIN jogo_playtime ptAnt
          ON ptAnt.id_jogo = ptAtual.id_jogo
         AND ptAnt.id_historico = ?
        JOIN jogo_main m
          ON m.id_jogo = ptAtual.id_jogo
         AND m.id_historico = ptAtual.id_historico
        LEFT JOIN jogo_metricas mt
          ON mt.id_jogo = ptAtual.id_jogo
         AND mt.id_historico = ptAtual.id_historico
        LEFT JOIN jogo_detalhes d
          ON d.id_historico = ptAtual.id_historico
         AND d.id_jogo = ptAtual.id_jogo
        LEFT JOIN jogo_midia mid
          ON mid.id_jogo = ptAtual.id_jogo
         AND mid.id_historico = ptAtual.id_historico
        WHERE ptAtual.id_historico = ?
          AND ptAtual.media_horas_duas_semanas IS NOT NULL
          AND ptAnt.media_horas_duas_semanas IS NOT NULL
          AND ptAtual.media_horas_duas_semanas > ptAnt.media_horas_duas_semanas
        ORDER BY aumentoHoras DESC, COALESCE(mt.peak_CCU, 0) DESC, m.id_jogo ASC
        LIMIT 10;
    `;
    return database.executar(instrucaoSQL, [idHistoricoAnterior, idHistoricoAtual]);
}

async function listaPromocao({ idStreamer, idUsuario } = {}) {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    const condicaoGenero = await obterCondicaoGenerosStreamer(idHistoricoAtual, idStreamer, idUsuario);
    if (!condicaoGenero) {
        return [];
    }

    const instrucaoSQL = `
        SELECT
            m.id_jogo            AS idJogo,
            m.nome               AS nome,
            d.generos            AS generos,
            m.preco              AS preco,
            a.desconto_pct       AS descontoPct,
            mid.imagem_cabecalho AS imagem
        FROM jogo_auxiliar a
        JOIN jogo_main m  ON m.id_jogo = a.id_jogo AND m.id_historico = a.id_historico
        JOIN jogo_detalhes d  ON d.id_historico = a.id_historico AND d.id_jogo = a.id_jogo
        LEFT JOIN jogo_metricas mt ON mt.id_jogo = a.id_jogo AND mt.id_historico = a.id_historico
        LEFT JOIN jogo_midia mid ON a.id_jogo = mid.id_jogo AND a.id_historico = mid.id_historico
        WHERE a.id_historico = ?
          AND a.desconto_pct > 0
          AND ${condicaoGenero.sql}
        ORDER BY a.desconto_pct DESC, COALESCE(mt.peak_CCU, 0) DESC, m.id_jogo ASC
        LIMIT 10;
    `;
    return database.executar(instrucaoSQL, [idHistoricoAtual, ...condicaoGenero.params]);
}

async function listaLancamentos() {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    const instrucaoSQL = `
        SELECT
            m.id_jogo            AS idJogo,
            m.nome               AS nome,
            d.generos            AS generos,
            DATE_FORMAT(m.data_lancamento, '%Y-%m-%d') AS dataLancamento,
            mid.imagem_cabecalho AS imagem
        FROM jogo_main m
        JOIN jogo_detalhes d  ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo
        LEFT JOIN jogo_metricas mt ON mt.id_jogo = m.id_jogo AND mt.id_historico = m.id_historico
        LEFT JOIN jogo_midia mid ON m.id_jogo = mid.id_jogo AND m.id_historico = mid.id_historico
        WHERE m.id_historico = ?
          AND m.data_lancamento BETWEEN DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY)
                                    AND DATE_ADD(DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY), INTERVAL 13 DAY)
        ORDER BY m.data_lancamento ASC, COALESCE(mt.peak_CCU, 0) DESC, m.id_jogo ASC
        LIMIT 10;
    `;
    return database.executar(instrucaoSQL, [idHistoricoAtual]);
}

async function graficoCcu() {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    const instrucaoSQL = `
        SELECT
            m.nome      AS nome,
            mt.peak_CCU AS peakCcu,
            ROUND((mt.avaliacoes_positivas + mt.avaliacoes_negativas) / 1000) AS concorrencia
        FROM jogo_metricas mt
        JOIN jogo_main m ON m.id_jogo = mt.id_jogo AND m.id_historico = mt.id_historico
        WHERE mt.id_historico = ?
        ORDER BY mt.peak_CCU DESC
        LIMIT 6;
    `;
    return database.executar(instrucaoSQL, [idHistoricoAtual]);
}

async function graficoTags() {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    const instrucaoSQL = `
        SELECT
            TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(d.generos, ',', n.n), ',', -1)) AS nome,
            COUNT(*) AS total
        FROM jogo_detalhes d
        JOIN (
            SELECT 1 AS n UNION ALL SELECT 2 UNION ALL SELECT 3
            UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6
        ) n
            ON CHAR_LENGTH(d.generos) - CHAR_LENGTH(REPLACE(d.generos, ',', '')) >= n.n - 1
        WHERE d.id_historico = ?
          AND d.generos IS NOT NULL
          AND TRIM(d.generos) <> ''
        GROUP BY nome
        HAVING nome <> ''
        ORDER BY total DESC
        LIMIT 5;
    `;
    return database.executar(instrucaoSQL, [idHistoricoAtual]);
}

async function graficoEngajamento() {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    // Filtra apenas jogos com ambos os campos de playtime preenchidos.
    // Ordena por maior engajamento recente (últimas 2 semanas) para mostrar
    // os jogos mais relevantes para o gráfico — não os maiores por CCU,
    // que frequentemente não têm o dado das 2 semanas disponível.
    const instrucaoSQL = `
        SELECT
            m.nome                       AS nome,
            COALESCE(p.media_horas_total, 0)         AS horasTotal,
            COALESCE(p.media_horas_duas_semanas, 0)  AS horasDuasSemanas
        FROM jogo_playtime p
        JOIN jogo_main m
          ON m.id_jogo = p.id_jogo AND m.id_historico = p.id_historico
        LEFT JOIN jogo_metricas mt
          ON mt.id_jogo = p.id_jogo AND mt.id_historico = p.id_historico
        WHERE p.id_historico = ?
          AND p.media_horas_duas_semanas IS NOT NULL
          AND p.media_horas_duas_semanas > 0
          AND p.media_horas_total IS NOT NULL
          AND p.media_horas_total > 0
        ORDER BY p.media_horas_duas_semanas DESC, COALESCE(mt.peak_CCU, 0) DESC, m.id_jogo ASC
        LIMIT 5;
    `;
    return database.executar(instrucaoSQL, [idHistoricoAtual]);
}

/*
 * graficoOportunidade — Ranking "Zona de Oportunidade"
 *
 * Responde à dor do streamer de pequeno/médio porte:
 * "Preciso encontrar jogos com boa recepção e menor concorrência."
 *
 * Score de oportunidade:
 *   aprovacao * (1 - peakCcu / peakCcuMax)
 *
 * Lógica: premia aprovação alta e penaliza CCU alto (mais concorrência).
 * Jogos gigantes (CS:GO, Dota) caem. Jogos bem avaliados com público
 * médio sobem — exatamente o nicho ideal para streamers pequenos.
 *
 * Filtragem (127k → ~8 barras úteis):
 *   1. Exige pelo menos 200 avaliações (dado confiável).
 *   2. Exige peak_CCU > 0.
 *   3. Top 300 por CCU como pool representativo do mercado relevante.
 *   4. Calcula score e retorna os 8 melhores.
 */
async function graficoOportunidade() {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    const instrucaoSQL = `
        SELECT
            m.nome          AS nome,
            m.id_jogo       AS idJogo,
            mt.peak_CCU     AS peakCcu,
            ROUND(
                COALESCE(
                    mt.taxa_aprovacao,
                    (mt.avaliacoes_positivas * 100.0)
                        / NULLIF(mt.avaliacoes_positivas + mt.avaliacoes_negativas, 0)
                ), 1
            )               AS aprovacao,
            (mt.avaliacoes_positivas + mt.avaliacoes_negativas) AS totalAvaliacoes
        FROM (
            SELECT id_jogo, id_historico, peak_CCU, taxa_aprovacao,
                   avaliacoes_positivas, avaliacoes_negativas
            FROM jogo_metricas
            WHERE id_historico = ?
              AND peak_CCU > 0
              AND (avaliacoes_positivas + avaliacoes_negativas) >= 200
            ORDER BY peak_CCU DESC
            LIMIT 300
        ) mt
        JOIN jogo_main m
          ON m.id_jogo = mt.id_jogo AND m.id_historico = ?
        ORDER BY peak_CCU DESC;
    `;

    const rows = await database.executar(instrucaoSQL, [idHistoricoAtual, idHistoricoAtual]);
    if (!rows || rows.length === 0) return [];

    const ccuMax = Math.max(...rows.map(r => Number(r.peakCcu) || 0));

    const comScore = rows.map(r => {
        const ap  = Number(r.aprovacao)  || 0;
        const ccu = Number(r.peakCcu)    || 0;
        // Score: premia aprovação, penaliza dominância de CCU
        const score = ccuMax > 0
            ? Math.round(ap * (1 - (ccu / ccuMax) * 0.7))
            : Math.round(ap);
        return { ...r, score };
    });

    // Ordena pelo score e devolve os 8 melhores
    comScore.sort((a, b) => b.score - a.score);
    return comScore.slice(0, 8).map(r => ({
        nome:            r.nome,
        idJogo:          r.idJogo,
        peakCcu:         Number(r.peakCcu)         || 0,
        aprovacao:       Number(r.aprovacao)        || 0,
        totalAvaliacoes: Number(r.totalAvaliacoes)  || 0,
        score:           r.score
    }));
}

const EXPRESSAO_APROVACAO = `
    COALESCE(
        mt.taxa_aprovacao,
        (mt.avaliacoes_positivas * 100.0) / NULLIF(mt.avaliacoes_positivas + mt.avaliacoes_negativas, 0)
    )
`;

const FAIXAS_PRECO_ROTULOS = [
    "Gratuitos",
    "Até R$ 15",
    "R$ 15–30",
    "R$ 30–60",
    "Acima de R$ 60"
];

function obterIndiceFaixaPreco(preco) {
    const valor = Number(preco) || 0;
    if (valor <= 0) return 0;
    if (valor <= 15) return 1;
    if (valor <= 30) return 2;
    if (valor <= 60) return 3;
    return 4;
}

async function consultarResumoLead(idHistorico, filtroGenero) {
    const temFiltro = Boolean(filtroGenero && filtroGenero.sql);
    const sql = `
        SELECT
            COUNT(*) AS totalJogos,
            SUM(CASE WHEN COALESCE(m.preco, 0) <= 0 THEN 1 ELSE 0 END) AS totalGratuitos,
            SUM(CASE WHEN m.preco > 0 THEN 1 ELSE 0 END) AS totalPagos,
            COALESCE(AVG(CASE WHEN m.preco > 0 THEN m.preco END), 0) AS precoMedioPago,
            COALESCE(AVG(${EXPRESSAO_APROVACAO}), 0) AS avaliacoesMedias,
            SUM(CASE WHEN ${EXPRESSAO_APROVACAO} >= 80 THEN 1 ELSE 0 END) AS totalBemAvaliados,
            SUM(CASE WHEN ${EXPRESSAO_APROVACAO} IS NOT NULL THEN 1 ELSE 0 END) AS totalComAvaliacao,
            COALESCE(AVG(COALESCE(mt.peak_CCU, 0)), 0) AS peakCcuMedio
        FROM jogo_main m
        LEFT JOIN jogo_metricas mt
            ON mt.id_jogo = m.id_jogo AND mt.id_historico = m.id_historico
        ${temFiltro ? "JOIN jogo_detalhes d ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo" : ""}
        WHERE m.id_historico = ?
        ${temFiltro ? `AND ${filtroGenero.sql}` : ""};
    `;
    const params = temFiltro ? [idHistorico, ...filtroGenero.params] : [idHistorico];
    const rows = await database.executar(sql, params);
    const row = (rows && rows[0]) || {};

    const totalJogos = Number(row.totalJogos) || 0;
    const totalGratuitos = Number(row.totalGratuitos) || 0;
    const totalComAvaliacao = Number(row.totalComAvaliacao) || 0;
    const totalBemAvaliados = Number(row.totalBemAvaliados) || 0;

    return {
        totalJogos,
        totalGratuitos,
        totalPagos: Number(row.totalPagos) || 0,
        percentualGratuitos: totalJogos > 0 ? Number(((totalGratuitos / totalJogos) * 100).toFixed(1)) : 0,
        precoMedioPago: Number(row.precoMedioPago) || 0,
        avaliacoesMedias: Number(row.avaliacoesMedias) || 0,
        percentualBemAvaliados: totalComAvaliacao > 0 ? Number(((totalBemAvaliados / totalComAvaliacao) * 100).toFixed(1)) : 0,
        peakCcuMedio: Number(row.peakCcuMedio) || 0
    };
}

async function consultarFaixasPrecoLead(idHistorico, filtroGenero) {
    const temFiltro = Boolean(filtroGenero && filtroGenero.sql);
    const sql = `
        SELECT
            CASE
                WHEN COALESCE(m.preco, 0) <= 0 THEN 0
                WHEN m.preco <= 15 THEN 1
                WHEN m.preco <= 30 THEN 2
                WHEN m.preco <= 60 THEN 3
                ELSE 4
            END AS faixaIdx,
            COUNT(*) AS total,
            COALESCE(AVG(${EXPRESSAO_APROVACAO}), 0) AS aprovacaoMedia,
            COALESCE(AVG(COALESCE(mt.peak_CCU, 0)), 0) AS peakCcuMedio
        FROM jogo_main m
        LEFT JOIN jogo_metricas mt
            ON mt.id_jogo = m.id_jogo AND mt.id_historico = m.id_historico
        ${temFiltro ? "JOIN jogo_detalhes d ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo" : ""}
        WHERE m.id_historico = ?
        ${temFiltro ? `AND ${filtroGenero.sql}` : ""}
        GROUP BY faixaIdx;
    `;
    const params = temFiltro ? [idHistorico, ...filtroGenero.params] : [idHistorico];
    const rows = await database.executar(sql, params);

    const faixas = FAIXAS_PRECO_ROTULOS.map((rotulo) => ({
        faixa: rotulo,
        total: 0,
        aprovacaoMedia: 0,
        peakCcuMedio: 0,
        qtdSimulacoes: 0
    }));

    for (const row of rows || []) {
        const idx = Number(row.faixaIdx);
        if (idx >= 0 && idx < faixas.length) {
            faixas[idx].total = Number(row.total) || 0;
            faixas[idx].aprovacaoMedia = Number(Number(row.aprovacaoMedia || 0).toFixed(1));
            faixas[idx].peakCcuMedio = Math.round(Number(row.peakCcuMedio) || 0);
        }
    }

    return faixas;
}

async function consultarBolhasMatriz(idHistorico, colunaTexto, filtroGenero, termosExcluidos) {
    const temFiltro = Boolean(filtroGenero && filtroGenero.sql);
    const excluidos = Array.from(new Set(["indie", ...termosExcluidos.map((t) => t.toLowerCase())]));
    const placeholdersExcluidos = excluidos.map(() => "?").join(", ");

    const sql = `
        SELECT
            TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(${colunaTexto}, ',', n.n), ',', -1)) AS nome,
            COUNT(*) AS total,
            COALESCE(AVG(${EXPRESSAO_APROVACAO}), 0) AS aprovacaoMedia,
            COALESCE(AVG(COALESCE(mt.peak_CCU, 0)), 0) AS peakCcuMedio,
            COALESCE(AVG(CASE WHEN m.preco > 0 THEN m.preco END), 0) AS precoMedioPago
        FROM jogo_detalhes d
        JOIN jogo_main m
            ON m.id_jogo = d.id_jogo AND m.id_historico = d.id_historico
        LEFT JOIN jogo_metricas mt
            ON mt.id_jogo = d.id_jogo AND mt.id_historico = d.id_historico
        JOIN (
            SELECT 1 AS n UNION ALL SELECT 2 UNION ALL SELECT 3
            UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6
        ) n
            ON CHAR_LENGTH(${colunaTexto}) - CHAR_LENGTH(REPLACE(${colunaTexto}, ',', '')) >= n.n - 1
        WHERE d.id_historico = ?
          AND ${colunaTexto} IS NOT NULL
          AND TRIM(${colunaTexto}) <> ''
          ${temFiltro ? `AND ${filtroGenero.sql}` : ""}
        GROUP BY nome
        HAVING nome <> ''
           AND LOWER(nome) NOT IN (${placeholdersExcluidos})
        ORDER BY total DESC
        LIMIT 8;
    `;

    const params = temFiltro
        ? [idHistorico, ...filtroGenero.params, ...excluidos]
        : [idHistorico, ...excluidos];

    const rows = await database.executar(sql, params);
    return (rows || []).map((r) => ({
        nome: r.nome,
        total: Number(r.total) || 0,
        aprovacaoMedia: Number(Number(r.aprovacaoMedia || 0).toFixed(1)),
        peakCcuMedio: Math.round(Number(r.peakCcuMedio) || 0),
        precoMedioPago: Number(Number(r.precoMedioPago || 0).toFixed(2))
    }));
}

async function consultarContextoEstudio(idUsuario, generoFiltro, temFiltroGenero) {
    const idUsuarioNum = Number(idUsuario);
    if (!Number.isInteger(idUsuarioNum) || idUsuarioNum <= 0) {
        return {
            nomeStudio: null,
            tipoJogo: null,
            totalSimulacoes: 0,
            simulacoesNoRecorte: 0,
            precoMedioSimulacoes: null,
            simulacoesPorFaixa: [0, 0, 0, 0, 0]
        };
    }

    const [corpRows, simRows] = await Promise.all([
        database.executar(
            "SELECT nome_studio AS nomeStudio, tipo_jogo AS tipoJogo FROM corporacao WHERE id_usuario = ? LIMIT 1;",
            [idUsuarioNum]
        ),
        database.executar(
            "SELECT nome_projeto AS nome, generos, preco_estimado AS preco FROM projeto_simulacao WHERE id_usuario = ?;",
            [idUsuarioNum]
        )
    ]);

    const corp = (corpRows && corpRows[0]) || {};
    const todasSimulacoes = simRows || [];
    const simulacoesAlvo = temFiltroGenero
        ? todasSimulacoes.filter((s) => generoCorresponde(s.generos, generoFiltro))
        : todasSimulacoes;

    const simulacoesPorFaixa = [0, 0, 0, 0, 0];
    let somaPrecos = 0;
    let qtdComPreco = 0;

    for (const sim of simulacoesAlvo) {
        const preco = Number(sim.preco);
        if (Number.isFinite(preco) && preco >= 0) {
            simulacoesPorFaixa[obterIndiceFaixaPreco(preco)] += 1;
            if (preco > 0) {
                somaPrecos += preco;
                qtdComPreco += 1;
            }
        }
    }

    return {
        nomeStudio: corp.nomeStudio || null,
        tipoJogo: corp.tipoJogo || null,
        totalSimulacoes: todasSimulacoes.length,
        simulacoesNoRecorte: simulacoesAlvo.length,
        precoMedioSimulacoes: qtdComPreco > 0 ? Number((somaPrecos / qtdComPreco).toFixed(2)) : null,
        simulacoesPorFaixa
    };
}

async function leadGeral(genero = "Todos", idUsuario = null) {
    const { idHistoricoAtual, idHistoricoAnterior } = await obterHistoricosReferencia();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return {
            generoFiltro: genero || "Todos",
            totalJogos: 0,
            totalMercadoGeral: 0,
            participacaoMercadoPct: 0,
            generoFrequente: "—",
            precoMedio: 0,
            precoMedioGeral: 0,
            percentualGratuitos: 0,
            avaliacoesMedias: 0,
            avaliacoesMediasGeral: 0,
            percentualBemAvaliados: 0,
            peakCcuMedio: 0,
            temHistoricoAnterior: false,
            comparativoAnterior: null,
            estudio: await consultarContextoEstudio(idUsuario, genero, false),
            matrizOportunidade: { tipo: "generos", mediaConcorrencia: 0, mediaAprovacao: 0, itens: [] },
            generos: [],
            faixasPrecoDetalhadas: FAIXAS_PRECO_ROTULOS.map((f) => ({
                faixa: f, total: 0, aprovacaoMedia: 0, peakCcuMedio: 0, qtdSimulacoes: 0
            })),
            faixasPreco: [0, 0, 0, 0, 0]
        };
    }

    const filtroGenero = construirCondicaoGenero(genero, "d.generos");
    const temFiltroGenero = Boolean(filtroGenero.sql);
    const sinonimosExcluidos = temFiltroGenero ? obterSinonimosGenero(genero) : [];

    const temAnterior = idHistoricoAnterior !== null && idHistoricoAnterior !== undefined;

    const [
        resumoAtual,
        resumoGlobal,
        resumoAnterior,
        faixasPrecoDetalhadas,
        bolhasGenero,
        estudio
    ] = await Promise.all([
        consultarResumoLead(idHistoricoAtual, filtroGenero),
        temFiltroGenero ? consultarResumoLead(idHistoricoAtual, null) : Promise.resolve(null),
        temAnterior ? consultarResumoLead(idHistoricoAnterior, filtroGenero) : Promise.resolve(null),
        consultarFaixasPrecoLead(idHistoricoAtual, filtroGenero),
        consultarBolhasMatriz(idHistoricoAtual, "d.generos", filtroGenero, sinonimosExcluidos),
        consultarContextoEstudio(idUsuario, genero, temFiltroGenero)
    ]);

    let tipoMatriz = temFiltroGenero ? "subgeneros" : "generos";
    let matrizItens = bolhasGenero;

    if (temFiltroGenero && matrizItens.length < 2) {
        const bolhasTags = await consultarBolhasMatriz(idHistoricoAtual, "d.tags", filtroGenero, sinonimosExcluidos);
        if (bolhasTags.length >= matrizItens.length) {
            matrizItens = bolhasTags;
            tipoMatriz = "tags";
        }
    }

    faixasPrecoDetalhadas.forEach((item, idx) => {
        item.qtdSimulacoes = estudio.simulacoesPorFaixa[idx] || 0;
    });

    const baseGlobal = resumoGlobal || resumoAtual;
    const participacaoMercadoPct = baseGlobal.totalJogos > 0
        ? Number(((resumoAtual.totalJogos / baseGlobal.totalJogos) * 100).toFixed(1))
        : 0;

    const comparativoAnterior = resumoAnterior
        ? {
            totalJogos: resumoAnterior.totalJogos,
            precoMedio: resumoAnterior.precoMedioPago,
            avaliacoesMedias: resumoAnterior.avaliacoesMedias,
            deltaJogos: resumoAtual.totalJogos - resumoAnterior.totalJogos,
            deltaPreco: Number((resumoAtual.precoMedioPago - resumoAnterior.precoMedioPago).toFixed(2)),
            deltaAprovacao: Number((resumoAtual.avaliacoesMedias - resumoAnterior.avaliacoesMedias).toFixed(1))
        }
        : null;

    const mediaConcorrencia = matrizItens.length > 0
        ? Number((matrizItens.reduce((acc, i) => acc + i.total, 0) / matrizItens.length).toFixed(1))
        : 0;
    const mediaAprovacaoMatriz = matrizItens.length > 0
        ? Number((matrizItens.reduce((acc, i) => acc + i.aprovacaoMedia, 0) / matrizItens.length).toFixed(1))
        : 0;

    return {
        generoFiltro: temFiltroGenero ? genero : "Todos",
        totalJogos: resumoAtual.totalJogos,
        totalMercadoGeral: baseGlobal.totalJogos,
        participacaoMercadoPct,
        generoFrequente: matrizItens.length > 0 ? matrizItens[0].nome : (temFiltroGenero ? genero : "—"),
        precoMedio: resumoAtual.precoMedioPago,
        precoMedioGeral: baseGlobal.precoMedioPago,
        percentualGratuitos: resumoAtual.percentualGratuitos,
        avaliacoesMedias: resumoAtual.avaliacoesMedias,
        avaliacoesMediasGeral: baseGlobal.avaliacoesMedias,
        percentualBemAvaliados: resumoAtual.percentualBemAvaliados,
        peakCcuMedio: Math.round(resumoAtual.peakCcuMedio),
        temHistoricoAnterior: Boolean(comparativoAnterior),
        comparativoAnterior,
        estudio,
        matrizOportunidade: {
            tipo: tipoMatriz,
            mediaConcorrencia,
            mediaAprovacao: mediaAprovacaoMatriz,
            itens: matrizItens
        },
        generos: matrizItens.map((i) => ({ nome: i.nome, total: i.total })),
        faixasPrecoDetalhadas,
        faixasPreco: faixasPrecoDetalhadas.map((f) => f.total)
    };
}

async function leadEspecifico({ genero, preco, margem }) {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return {
            totalJogos: 0,
            precoMedio: 0,
            mediaAprovacao: 0,
            melhores: [],
            piores: []
        };
    }

    const precoNum = Number(preco);
    const margemNum = Math.min(100, Math.max(0, Number(margem) || 0));
    const limiteInferior = Number((precoNum * (1 - margemNum / 100)).toFixed(2));
    const limiteSuperior = Number((precoNum * (1 + margemNum / 100)).toFixed(2));

    const filtroGenero = construirCondicaoGenero(genero, "d.generos");
    if (!filtroGenero.sql) {
        return {
            totalJogos: 0,
            precoMedio: 0,
            mediaAprovacao: 0,
            melhores: [],
            piores: []
        };
    }

    const baseWhere = `
        WHERE m.id_historico = ?
          AND m.preco IS NOT NULL
          AND m.preco BETWEEN ? AND ?
          AND ${filtroGenero.sql}
    `;
    const baseParams = [idHistoricoAtual, limiteInferior, limiteSuperior, ...filtroGenero.params];

    const sqlResumo = `
        SELECT
            COUNT(*) AS totalJogos,
            COALESCE(AVG(m.preco), 0) AS precoMedio,
            COALESCE(AVG(${EXPRESSAO_APROVACAO}), 0) AS mediaAprovacao
        FROM jogo_main m
        JOIN jogo_detalhes d
            ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo
        LEFT JOIN jogo_metricas mt
            ON mt.id_jogo = m.id_jogo AND mt.id_historico = m.id_historico
        ${baseWhere};
    `;

    const sqlRankingBase = (ordemSql) => `
        SELECT
            m.id_jogo AS idJogo,
            m.nome AS nome,
            m.preco AS preco,
            ROUND(${EXPRESSAO_APROVACAO}, 1) AS aprovacao
        FROM jogo_main m
        JOIN jogo_detalhes d
            ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo
        JOIN jogo_metricas mt
            ON mt.id_jogo = m.id_jogo AND mt.id_historico = m.id_historico
        ${baseWhere}
          AND ${EXPRESSAO_APROVACAO} IS NOT NULL
        ORDER BY ${ordemSql}
        LIMIT 5;
    `;

    const [resumoRows, melhoresRows, pioresRows] = await Promise.all([
        database.executar(sqlResumo, baseParams),
        database.executar(sqlRankingBase("aprovacao DESC, COALESCE(mt.qtd_recomendacoes, 0) DESC, mt.peak_CCU DESC"), baseParams),
        database.executar(sqlRankingBase("aprovacao ASC, COALESCE(mt.qtd_recomendacoes, 0) DESC, mt.peak_CCU DESC"), baseParams)
    ]);

    const resumo = (resumoRows && resumoRows[0]) || {};
    const melhores = (melhoresRows || []).map((j) => ({
        idJogo: j.idJogo,
        nome: j.nome,
        preco: Number(j.preco) || 0,
        aprovacao: Number(j.aprovacao) || 0
    }));

    const idsMelhores = new Set(melhores.map((j) => j.idJogo));
    const piores = (pioresRows || [])
        .filter((j) => !idsMelhores.has(j.idJogo))
        .map((j) => ({
            idJogo: j.idJogo,
            nome: j.nome,
            preco: Number(j.preco) || 0,
            aprovacao: Number(j.aprovacao) || 0
        }));

    return {
        totalJogos: Number(resumo.totalJogos) || 0,
        precoMedio: Number(resumo.precoMedio) || 0,
        mediaAprovacao: Number(resumo.mediaAprovacao) || 0,
        melhores,
        piores
    };
}

const RADAR_LABELS = [
    "Afinidade de gênero",
    "Caça-promoções",
    "Foco indie",
    "Variedade",
    "Novidades",
    "Dificuldade"
];

function extrairListaGeneros(texto) {
    return String(texto || "")
        .split(",")
        .map((g) => g.trim())
        .filter(Boolean);
}

function calcularMetricasPerfil(itens) {
    if (!Array.isArray(itens) || itens.length === 0) {
        return [0, 0, 0, 0, 0, 0];
    }

    const contagemGeneros = new Map();
    const generosDistintos = new Set();
    let totalComCatalogo = 0;
    let totalEmPromocao = 0;
    let totalFocoIndie = 0;
    let totalNovidades = 0;
    let totalDificuldade = 0;

    const regexDificuldade = /(dif[ií]cil|difficult|hardcore|souls|roguelike|metroidvania|precision|precis[aã]o|permadeath|challenging)/i;

    for (const item of itens) {
        const generosItem = extrairListaGeneros(item.generos);
        const generosEfetivos = generosItem.length > 0
            ? generosItem
            : (item.categoria ? [String(item.categoria).trim()] : []);

        const generosUnicosItem = new Set(generosEfetivos.map((g) => g.toLowerCase()));
        for (const gLower of generosUnicosItem) {
            generosDistintos.add(gLower);
            contagemGeneros.set(gLower, (contagemGeneros.get(gLower) || 0) + 1);
        }

        const textoCompleto = `${item.generos || ""},${item.tags || ""},${item.categoria || ""}`.toLowerCase();
        if (textoCompleto.includes("indie")) {
            totalFocoIndie += 1;
        }
        if (regexDificuldade.test(textoCompleto)) {
            totalDificuldade += 1;
        }

        if (item.temCatalogo) {
            totalComCatalogo += 1;
            if (Number(item.descontoPct) > 0) {
                totalEmPromocao += 1;
            }
            if (Number(item.isLancamento) === 1) {
                totalNovidades += 1;
            }
        }
    }

    const maiorGenero = contagemGeneros.size > 0
        ? Math.max(...contagemGeneros.values())
        : 0;

    const afinidadeGenero = Math.min(100, Math.round((maiorGenero / itens.length) * 100));
    const cacaPromocoes = totalComCatalogo > 0
        ? Math.round((totalEmPromocao / totalComCatalogo) * 100)
        : 0;
    const focoIndie = Math.round((totalFocoIndie / itens.length) * 100);
    const variedade = Math.min(100, Math.round((generosDistintos.size / 6) * 100));
    const novidades = totalComCatalogo > 0
        ? Math.round((totalNovidades / totalComCatalogo) * 100)
        : 0;
    const dificuldade = Math.round((totalDificuldade / itens.length) * 100);

    return [
        afinidadeGenero,
        cacaPromocoes,
        focoIndie,
        variedade,
        novidades,
        dificuldade
    ];
}

async function resolverIdStreamer(idStreamer, idUsuario) {
    const idStreamerNum = Number(idStreamer);
    if (Number.isInteger(idStreamerNum) && idStreamerNum > 0) {
        return idStreamerNum;
    }

    const idUsuarioNum = Number(idUsuario);
    if (Number.isInteger(idUsuarioNum) && idUsuarioNum > 0) {
        const rows = await database.executar(
            "SELECT id_streamer AS idStreamer FROM streamer WHERE id_usuario = ? LIMIT 1;",
            [idUsuarioNum]
        );
        if (rows && rows[0] && rows[0].idStreamer) {
            return Number(rows[0].idStreamer);
        }
    }

    return null;
}

async function graficoPerfil(idStreamer, idUsuario) {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    const idStreamerResolvido = await resolverIdStreamer(idStreamer, idUsuario);

    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return {
            labels: RADAR_LABELS,
            voce: [0, 0, 0, 0, 0, 0],
            mediaStreamers: [0, 0, 0, 0, 0, 0],
            totalInteracoes: 0
        };
    }

    const sqlAvaliacoes = `
        SELECT
            av.id_streamer AS idStreamer,
            av.id_jogo AS idJogo,
            LOWER(TRIM(m.nome)) AS chaveNome,
            d.generos AS generos,
            d.tags AS tags,
            COALESCE(a.desconto_pct, 0) AS descontoPct,
            CASE
                WHEN m.data_lancamento >= (CURDATE() - INTERVAL 18 MONTH) THEN 1
                ELSE 0
            END AS isLancamento
        FROM avaliacao_jogo av
        JOIN jogo_main m
            ON m.id_jogo = av.id_jogo AND m.id_historico = ?
        LEFT JOIN jogo_detalhes d
            ON d.id_jogo = av.id_jogo AND d.id_historico = ?
        LEFT JOIN jogo_auxiliar a
            ON a.id_jogo = av.id_jogo AND a.id_historico = ?
        WHERE av.curtido = 1
           OR av.lista_desejos = 1
           OR av.ja_transmitido = 1;
    `;

    const sqlLives = `
        SELECT
            id_streamer AS idStreamer,
            nome_jogo AS nomeJogo,
            categoria AS categoria
        FROM live;
    `;

    const [avaliacoesRows, livesRows] = await Promise.all([
        database.executar(sqlAvaliacoes, [idHistoricoAtual, idHistoricoAtual, idHistoricoAtual]),
        database.executar(sqlLives)
    ]);

    const nomesLives = Array.from(new Set(
        (livesRows || [])
            .map((l) => String(l.nomeJogo || "").trim().toLowerCase())
            .filter(Boolean)
    ));

    const mapaJogosPorNome = new Map();
    if (nomesLives.length > 0) {
        const placeholders = nomesLives.map(() => "?").join(", ");
        const jogosCatalogo = await database.executar(
            `SELECT
                m.id_jogo AS idJogo,
                LOWER(TRIM(m.nome)) AS chaveNome,
                d.generos AS generos,
                d.tags AS tags,
                COALESCE(a.desconto_pct, 0) AS descontoPct,
                CASE
                    WHEN m.data_lancamento >= (CURDATE() - INTERVAL 18 MONTH) THEN 1
                    ELSE 0
                END AS isLancamento
             FROM jogo_main m
             LEFT JOIN jogo_detalhes d
                ON d.id_jogo = m.id_jogo AND d.id_historico = m.id_historico
             LEFT JOIN jogo_auxiliar a
                ON a.id_jogo = m.id_jogo AND a.id_historico = m.id_historico
             WHERE m.id_historico = ?
               AND LOWER(TRIM(m.nome)) IN (${placeholders});`,
            [idHistoricoAtual, ...nomesLives]
        );

        for (const jogo of jogosCatalogo || []) {
            if (jogo.chaveNome && !mapaJogosPorNome.has(jogo.chaveNome)) {
                mapaJogosPorNome.set(jogo.chaveNome, jogo);
            }
        }
    }

    const itensPorStreamer = new Map();
    const chavesVistasPorStreamer = new Map();

    function adicionarItemStreamer(idStr, chaveUnica, item) {
        const idNum = Number(idStr);
        if (!Number.isInteger(idNum) || idNum <= 0) return;

        if (!itensPorStreamer.has(idNum)) {
            itensPorStreamer.set(idNum, []);
            chavesVistasPorStreamer.set(idNum, new Set());
        }

        const vistas = chavesVistasPorStreamer.get(idNum);
        if (chaveUnica && vistas.has(chaveUnica)) return;
        if (chaveUnica) vistas.add(chaveUnica);

        itensPorStreamer.get(idNum).push(item);
    }

    for (const av of avaliacoesRows || []) {
        const chave = av.chaveNome ? `nome:${av.chaveNome}` : `id:${av.idJogo}`;
        adicionarItemStreamer(av.idStreamer, chave, {
            generos: av.generos,
            tags: av.tags,
            categoria: null,
            descontoPct: av.descontoPct,
            isLancamento: av.isLancamento,
            temCatalogo: true
        });
    }

    for (const live of livesRows || []) {
        const chaveNome = String(live.nomeJogo || "").trim().toLowerCase();
        const cat = String(live.categoria || "").trim();
        if (!chaveNome && !cat) continue;

        const catalogo = chaveNome ? mapaJogosPorNome.get(chaveNome) : null;
        const chave = chaveNome ? `nome:${chaveNome}` : `cat:${cat.toLowerCase()}`;

        adicionarItemStreamer(live.idStreamer, chave, {
            generos: catalogo ? catalogo.generos : null,
            tags: catalogo ? catalogo.tags : null,
            categoria: cat || null,
            descontoPct: catalogo ? catalogo.descontoPct : 0,
            isLancamento: catalogo ? catalogo.isLancamento : 0,
            temCatalogo: Boolean(catalogo)
        });
    }

    const itensStreamer = idStreamerResolvido
        ? (itensPorStreamer.get(idStreamerResolvido) || [])
        : [];
    const voce = calcularMetricasPerfil(itensStreamer);

    let mediaStreamers = [0, 0, 0, 0, 0, 0];
    const perfisStreamers = Array.from(itensPorStreamer.values())
        .filter((lista) => lista.length > 0)
        .map((lista) => calcularMetricasPerfil(lista));

    if (perfisStreamers.length > 0) {
        mediaStreamers = RADAR_LABELS.map((_, idx) => {
            const soma = perfisStreamers.reduce((acc, p) => acc + p[idx], 0);
            return Math.round(soma / perfisStreamers.length);
        });
    } else {
        // Fallback real baseado no catálogo atual quando ainda não existem avaliações/lives cadastradas
        const amostraCatalogo = await database.executar(
            `SELECT
                d.generos AS generos,
                d.tags AS tags,
                COALESCE(a.desconto_pct, 0) AS descontoPct,
                CASE
                    WHEN m.data_lancamento >= (CURDATE() - INTERVAL 18 MONTH) THEN 1
                    ELSE 0
                END AS isLancamento
             FROM jogo_metricas mt
             JOIN jogo_main m
                ON m.id_jogo = mt.id_jogo AND m.id_historico = mt.id_historico
             LEFT JOIN jogo_detalhes d
                ON d.id_jogo = m.id_jogo AND d.id_historico = m.id_historico
             LEFT JOIN jogo_auxiliar a
                ON a.id_jogo = m.id_jogo AND a.id_historico = m.id_historico
             WHERE mt.id_historico = ?
             ORDER BY mt.peak_CCU DESC
             LIMIT 200;`,
            [idHistoricoAtual]
        );

        mediaStreamers = calcularMetricasPerfil(
            (amostraCatalogo || []).map((j) => ({
                generos: j.generos,
                tags: j.tags,
                categoria: null,
                descontoPct: j.descontoPct,
                isLancamento: j.isLancamento,
                temCatalogo: true
            }))
        );
    }

    return {
        labels: RADAR_LABELS,
        voce,
        mediaStreamers,
        totalInteracoes: itensStreamer.length
    };
}

module.exports = {
    jogoDestaque,
    indicadores,
    listaEmAlta,
    listaPromocao,
    listaLancamentos,
    graficoCcu,
    graficoTags,
    graficoEngajamento,
    graficoOportunidade,
    graficoPerfil,
    leadGeral,
    leadEspecifico
};
