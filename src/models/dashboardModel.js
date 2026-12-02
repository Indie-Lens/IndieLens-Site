const database = require("../database/config");
const { construirCondicaoGenero } = require("../utils/generosHelper");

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
    graficoPerfil,
    leadGeral,
    leadEspecifico
};
