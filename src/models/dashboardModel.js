const database = require("../database/config");
const { construirCondicaoGenero } = require("../utils/generosHelper");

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
        FROM jogo_metricas mt
        JOIN jogo_main m ON m.id_jogo = mt.id_jogo AND m.id_historico = mt.id_historico
        JOIN jogo_detalhes d  ON d.id_historico = mt.id_historico AND d.id_jogo = mt.id_jogo
        LEFT JOIN jogo_midia mid ON mt.id_jogo = mid.id_jogo AND mt.id_historico = mid.id_historico
        LEFT JOIN jogo_auxiliar a ON mt.id_jogo = a.id_jogo AND mt.id_historico = a.id_historico
        WHERE mt.id_historico = ?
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
            (SELECT COUNT(*) FROM jogo_main WHERE id_historico = ?) AS jogosEmAlta,
            (SELECT COUNT(*) FROM jogo_auxiliar WHERE id_historico = ? AND desconto_pct > 0) AS emPromocao,
            (SELECT COUNT(*) FROM jogo_main WHERE id_historico = ? AND data_lancamento >= (CURDATE() - INTERVAL 18 MONTH)) AS lancamentos;
    `;
    return database.executar(instrucaoSQL, [idHistoricoAtual, idHistoricoAtual, idHistoricoAtual]);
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
        FROM jogo_metricas mt
        JOIN jogo_main m ON m.id_jogo = mt.id_jogo AND m.id_historico = mt.id_historico
        JOIN jogo_detalhes d  ON d.id_historico = mt.id_historico AND d.id_jogo = mt.id_jogo
        LEFT JOIN jogo_midia mid ON mt.id_jogo = mid.id_jogo AND mt.id_historico = mid.id_historico
        WHERE mt.id_historico = ?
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
        FROM jogo_auxiliar a
        JOIN jogo_main m  ON m.id_jogo = a.id_jogo AND m.id_historico = a.id_historico
        JOIN jogo_detalhes d  ON d.id_historico = a.id_historico AND d.id_jogo = a.id_jogo
        LEFT JOIN jogo_midia mid ON a.id_jogo = mid.id_jogo AND a.id_historico = mid.id_historico
        WHERE a.id_historico = ? AND a.desconto_pct > 0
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

    const instrucaoSQL = `
        SELECT
            m.nome                       AS nome,
            p.media_horas_total          AS horasTotal,
            p.media_horas_duas_semanas   AS horasDuasSemanas
        FROM jogo_metricas mt
        JOIN jogo_main m ON m.id_jogo = mt.id_jogo AND m.id_historico = mt.id_historico
        JOIN jogo_playtime p  ON mt.id_jogo = p.id_jogo AND mt.id_historico = p.id_historico
        WHERE mt.id_historico = ?
        ORDER BY mt.peak_CCU DESC
        LIMIT 4;
    `;
    return database.executar(instrucaoSQL, [idHistoricoAtual]);
}

const EXPRESSAO_APROVACAO = `
    COALESCE(
        mt.taxa_aprovacao,
        (mt.avaliacoes_positivas * 100.0) / NULLIF(mt.avaliacoes_positivas + mt.avaliacoes_negativas, 0)
    )
`;

async function leadGeral(genero = "Todos") {
    const idHistoricoAtual = await obterIdHistoricoAtual();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return {
            totalJogos: 0,
            generoFrequente: "—",
            precoMedio: 0,
            avaliacoesMedias: 0,
            generos: [],
            faixasPreco: [0, 0, 0, 0]
        };
    }

    const filtroGenero = construirCondicaoGenero(genero, "d.generos");
    const temFiltroGenero = Boolean(filtroGenero.sql);

    const sqlResumo = `
        SELECT
            COUNT(*) AS totalJogos,
            COALESCE(AVG(COALESCE(m.preco, 0)), 0) AS precoMedio,
            COALESCE(AVG(${EXPRESSAO_APROVACAO}), 0) AS avaliacoesMedias,
            SUM(CASE WHEN COALESCE(m.preco, 0) <= 0 THEN 1 ELSE 0 END) AS faixaGratuitos,
            SUM(CASE WHEN m.preco > 0 AND m.preco <= 10 THEN 1 ELSE 0 END) AS faixaAte10,
            SUM(CASE WHEN m.preco > 10 AND m.preco <= 30 THEN 1 ELSE 0 END) AS faixa10a30,
            SUM(CASE WHEN m.preco > 30 THEN 1 ELSE 0 END) AS faixaAcima30
        FROM jogo_main m
        LEFT JOIN jogo_metricas mt
            ON mt.id_jogo = m.id_jogo AND mt.id_historico = m.id_historico
        ${temFiltroGenero ? "JOIN jogo_detalhes d ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo" : ""}
        WHERE m.id_historico = ?
        ${temFiltroGenero ? `AND ${filtroGenero.sql}` : ""};
    `;

    const sqlGeneros = `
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
          ${temFiltroGenero ? `AND ${filtroGenero.sql}` : ""}
        GROUP BY nome
        HAVING nome <> ''
        ORDER BY total DESC
        LIMIT 6;
    `;

    const paramsResumo = temFiltroGenero ? [idHistoricoAtual, ...filtroGenero.params] : [idHistoricoAtual];
    const paramsGeneros = temFiltroGenero ? [idHistoricoAtual, ...filtroGenero.params] : [idHistoricoAtual];

    const [resumoRows, generosRows] = await Promise.all([
        database.executar(sqlResumo, paramsResumo),
        database.executar(sqlGeneros, paramsGeneros)
    ]);

    const resumo = (resumoRows && resumoRows[0]) || {};
    const generos = (generosRows || []).map((g) => ({
        nome: g.nome,
        total: Number(g.total) || 0
    }));

    return {
        totalJogos: Number(resumo.totalJogos) || 0,
        generoFrequente: generos.length > 0 ? generos[0].nome : "—",
        precoMedio: Number(resumo.precoMedio) || 0,
        avaliacoesMedias: Number(resumo.avaliacoesMedias) || 0,
        generos,
        faixasPreco: [
            Number(resumo.faixaGratuitos) || 0,
            Number(resumo.faixaAte10) || 0,
            Number(resumo.faixa10a30) || 0,
            Number(resumo.faixaAcima30) || 0
        ]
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

module.exports = {
    jogoDestaque,
    indicadores,
    listaEmAlta,
    listaPromocao,
    listaLancamentos,
    graficoCcu,
    graficoTags,
    graficoEngajamento,
    leadGeral,
    leadEspecifico
};
