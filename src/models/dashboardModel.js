const database = require("../database/config");

/*
 * Todas as consultas usam o histórico mais recente (idHistoricoAtual escalar),
 * já que a base atualiza semanalmente e o mesmo jogo tem vários registros.
 * A parte de "perfil do streamer" (match / radar) fica de fora por enquanto.
 */

async function obterIdHistoricoAtual() {
    const linhas = await database.executar("SELECT MAX(id_historico) AS idHistoricoAtual FROM historico_base;");
    return linhas && linhas[0] ? linhas[0].idHistoricoAtual : null;
}

async function jogoDestaque() {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    const instrucaoSQL = `
        SELECT
            m.id_jogo              AS idJogo,
            m.nome                 AS nome,
            m.desenvolvedor        AS desenvolvedor,
            m.preco                AS preco,
            m.data_lancamento      AS dataLancamento,
            d.generos              AS generos,
            d.tags                 AS tags,
            d.descricao            AS descricao,
            mid.imagem_cabecalho   AS imagem,
            mt.peak_CCU            AS peakCcu,
            mt.nota_score          AS notaScore,
            a.desconto_pct         AS descontoPct
        FROM jogo_main m
        JOIN jogo_metricas mt ON m.id_jogo = mt.id_jogo AND m.id_historico = mt.id_historico
        JOIN jogo_detalhes d  ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo
        LEFT JOIN jogo_midia mid ON m.id_jogo = mid.id_jogo AND m.id_historico = mid.id_historico
        LEFT JOIN jogo_auxiliar a ON m.id_jogo = a.id_jogo AND m.id_historico = a.id_historico
        WHERE m.id_historico = ?
        ORDER BY mt.nota_score DESC, mt.peak_CCU DESC
        LIMIT 1;
    `;
    return database.executar(instrucaoSQL, [idHistoricoAtual]);
}

async function indicadores() {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [{ jogosEmAlta: 0, emPromocao: 0, lancamentos: 0 }];
    }

    const instrucaoSQL = `
        SELECT
            jm.jogosEmAlta,
            (SELECT COUNT(*) FROM jogo_auxiliar WHERE id_historico = ? AND desconto_pct > 0) AS emPromocao,
            jm.lancamentos
        FROM (
            SELECT
                COUNT(*) AS jogosEmAlta,
                COALESCE(SUM(CASE WHEN data_lancamento >= (CURDATE() - INTERVAL 18 MONTH) THEN 1 ELSE 0 END), 0) AS lancamentos
            FROM jogo_main
            WHERE id_historico = ?
        ) jm;
    `;
    return database.executar(instrucaoSQL, [idHistoricoAtual, idHistoricoAtual]);
}

async function listaEmAlta() {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    const instrucaoSQL = `
        SELECT
            m.id_jogo            AS idJogo,
            m.nome               AS nome,
            d.generos            AS generos,
            mt.peak_CCU          AS peakCcu,
            mid.imagem_cabecalho AS imagem
        FROM jogo_main m
        JOIN jogo_metricas mt ON m.id_jogo = mt.id_jogo AND m.id_historico = mt.id_historico
        JOIN jogo_detalhes d  ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo
        LEFT JOIN jogo_midia mid ON m.id_jogo = mid.id_jogo AND m.id_historico = mid.id_historico
        WHERE m.id_historico = ?
        ORDER BY mt.peak_CCU DESC
        LIMIT 10;
    `;
    return database.executar(instrucaoSQL, [idHistoricoAtual]);
}

async function listaPromocao() {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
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
        FROM jogo_main m
        JOIN jogo_auxiliar a  ON m.id_jogo = a.id_jogo  AND m.id_historico = a.id_historico
        JOIN jogo_detalhes d  ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo
        LEFT JOIN jogo_midia mid ON m.id_jogo = mid.id_jogo AND m.id_historico = mid.id_historico
        WHERE m.id_historico = ? AND a.desconto_pct > 0
        ORDER BY a.desconto_pct DESC
        LIMIT 10;
    `;
    return database.executar(instrucaoSQL, [idHistoricoAtual]);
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
            m.data_lancamento    AS dataLancamento,
            mid.imagem_cabecalho AS imagem
        FROM jogo_main m
        JOIN jogo_detalhes d  ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo
        LEFT JOIN jogo_midia mid ON m.id_jogo = mid.id_jogo AND m.id_historico = mid.id_historico
        WHERE m.id_historico = ?
        ORDER BY m.data_lancamento DESC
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
        FROM jogo_main m
        JOIN jogo_metricas mt ON m.id_jogo = mt.id_jogo AND m.id_historico = mt.id_historico
        WHERE m.id_historico = ?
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

    const instrucaoSQL = `
        SELECT
            m.nome                       AS nome,
            p.media_horas_total          AS horasTotal,
            p.media_horas_duas_semanas   AS horasDuasSemanas
        FROM jogo_main m
        JOIN jogo_metricas mt ON m.id_jogo = mt.id_jogo AND m.id_historico = mt.id_historico
        JOIN jogo_playtime p  ON m.id_jogo = p.id_jogo  AND m.id_historico = p.id_historico
        WHERE m.id_historico = ?
        ORDER BY mt.peak_CCU DESC
        LIMIT 4;
    `;
    return database.executar(instrucaoSQL, [idHistoricoAtual]);
}

module.exports = {
    jogoDestaque,
    indicadores,
    listaEmAlta,
    listaPromocao,
    listaLancamentos,
    graficoCcu,
    graficoTags,
    graficoEngajamento
};
