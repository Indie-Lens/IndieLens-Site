var database = require("../database/config");
var { construirCondicaoGenero } = require("../utils/generosHelper");

const MAPA_ORDEM = {
    viewers: "mt.peak_CCU DESC, m.id_jogo ASC",
    avaliacao: "avaliacaoPct DESC, mt.peak_CCU DESC, m.id_jogo ASC",
    recentes: "m.data_lancamento DESC, m.id_jogo ASC",
    horas: "pt.media_horas_total DESC, mt.peak_CCU DESC, m.id_jogo ASC"
};

const MAPA_PLATAFORMA = {
    windows: "s.suporte_windows = 1",
    mac: "s.suporte_MAC = 1",
    linux: "s.suporte_linux = 1"
};

function construirFiltros({ idHistoricoAtual, busca, genero, plataforma }) {
    const clausulas = ["m.id_historico = ?"];
    const params = [idHistoricoAtual];

    if (busca && busca.trim() !== "") {
        const termo = `%${busca.trim()}%`;
        clausulas.push(
            "(LOWER(COALESCE(m.nome, '')) LIKE LOWER(?) OR LOWER(COALESCE(d.generos, '')) LIKE LOWER(?) OR LOWER(COALESCE(m.desenvolvedor, '')) LIKE LOWER(?))"
        );
        params.push(termo, termo, termo);
    }

    const filtroGenero = construirCondicaoGenero(genero, "d.generos");
    if (filtroGenero.sql) {
        clausulas.push(filtroGenero.sql);
        params.push(...filtroGenero.params);
    }

    if (plataforma && MAPA_PLATAFORMA[plataforma.trim().toLowerCase()]) {
        clausulas.push(MAPA_PLATAFORMA[plataforma.trim().toLowerCase()]);
    }

    return {
        whereSql: clausulas.join(" AND "),
        params
    };
}

async function obterHistoricosReferencia(incluirAnterior = false) {
    const histAtualRows = await database.executar("SELECT MAX(id_historico) AS idHistoricoAtual FROM historico_base;");
    const idHistoricoAtual = histAtualRows && histAtualRows[0] ? histAtualRows[0].idHistoricoAtual : null;

    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return { idHistoricoAtual: null, idHistoricoAnterior: null };
    }

    if (!incluirAnterior) {
        return { idHistoricoAtual, idHistoricoAnterior: null };
    }

    const histAntRows = await database.executar(
        "SELECT MAX(id_historico) AS idHistoricoAnterior FROM historico_base WHERE id_historico < ?;",
        [idHistoricoAtual]
    );
    const idHistoricoAnterior = histAntRows && histAntRows[0] ? histAntRows[0].idHistoricoAnterior : null;

    return { idHistoricoAtual, idHistoricoAnterior };
}

async function listarJogos({ busca, genero, plataforma, ordem, limit, offset }) {
    // Etapa 0: buscar o histórico mais recente e o penúltimo uma única vez
    const { idHistoricoAtual, idHistoricoAnterior } = await obterHistoricosReferencia(true);

    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    // Etapa 1: paginar primeiro no histórico atual (JOIN apenas nas tabelas de filtro/ordenação)
    const { whereSql, params } = construirFiltros({ idHistoricoAtual, busca, genero, plataforma });
    const orderBy = MAPA_ORDEM[ordem] || MAPA_ORDEM.viewers;
    const limiteConsulta = Number.isInteger(limit) && limit > 0 ? limit : 20;
    const offsetConsulta = Number.isInteger(offset) && offset >= 0 ? offset : 0;

    const sqlPagina = `
        SELECT
            m.id_jogo AS idJogo,
            m.nome AS nome,
            m.desenvolvedor AS desenvolvedor,
            m.preco AS preco,
            m.data_lancamento AS dataLancamento,
            d.generos AS generos,
            d.tags AS tags,
            d.descricao AS descricao,
            COALESCE(s.suporte_windows, 0) AS suporteWindows,
            COALESCE(s.suporte_MAC, 0) AS suporteMac,
            COALESCE(s.suporte_linux, 0) AS suporteLinux,
            mt.peak_CCU AS peakCcuAtual,
            ROUND((COALESCE(mt.peak_CCU, 0) / 100.0) / PI(), 1) AS avgViewers,
            COALESCE(pt.media_horas_total, 0) AS horasMedias,
            pt.media_horas_total AS mediaHorasAtual,
            COALESCE(pt.mediana_horas_total, 0) AS horasMedianas,
            ROUND(
                COALESCE(
                    mt.taxa_aprovacao,
                    (mt.avaliacoes_positivas * 100.0) / NULLIF(mt.avaliacoes_positivas + mt.avaliacoes_negativas, 0),
                    0
                ),
                1
            ) AS avaliacaoPct
        FROM jogo_main m
        LEFT JOIN jogo_metricas mt
            ON mt.id_jogo = m.id_jogo AND mt.id_historico = m.id_historico
        LEFT JOIN jogo_playtime pt
            ON pt.id_jogo = m.id_jogo AND pt.id_historico = m.id_historico
        LEFT JOIN jogo_detalhes d
            ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo
        LEFT JOIN jogo_suporte s
            ON s.id_jogo = m.id_jogo AND s.id_historico = m.id_historico
        WHERE ${whereSql}
        ORDER BY ${orderBy}
        LIMIT ? OFFSET ?;
    `;

    const jogosPagina = await database.executar(sqlPagina, [...params, limiteConsulta, offsetConsulta]);
    if (!jogosPagina || jogosPagina.length === 0) {
        return [];
    }

    // Etapa 2: buscar mídia, playtime anterior e últimos 5 peak_CCU somente para os <= 21 jogos da página
    const idsJogos = jogosPagina.map((j) => j.idJogo);
    const placeholders = idsJogos.map(() => "?").join(", ");

    const promessaMidia = database.executar(
        `SELECT id_jogo AS idJogo, imagem_cabecalho AS imagem
         FROM jogo_midia
         WHERE id_historico = ? AND id_jogo IN (${placeholders});`,
        [idHistoricoAtual, ...idsJogos]
    );

    const promessaPlaytimeAnterior = (idHistoricoAnterior !== null && idHistoricoAnterior !== undefined)
        ? database.executar(
            `SELECT id_jogo AS idJogo, media_horas_total AS mediaHorasAnterior
             FROM jogo_playtime
             WHERE id_historico = ? AND id_jogo IN (${placeholders});`,
            [idHistoricoAnterior, ...idsJogos]
        )
        : Promise.resolve([]);

    const promessaCcuHistorico = database.executar(
        `SELECT id_jogo AS idJogo, peak_CCU AS peakCcu
         FROM jogo_metricas
         WHERE id_jogo IN (${placeholders})
         ORDER BY id_jogo ASC, id_historico DESC;`,
        idsJogos
    );

    const [midiaRows, playtimeAntRows, ccuRows] = await Promise.all([
        promessaMidia,
        promessaPlaytimeAnterior,
        promessaCcuHistorico
    ]);

    const mapaImagem = {};
    for (const item of midiaRows || []) {
        mapaImagem[item.idJogo] = item.imagem;
    }

    const mapaMediaAnterior = {};
    for (const item of playtimeAntRows || []) {
        mapaMediaAnterior[item.idJogo] = item.mediaHorasAnterior;
    }

    const ccuPorJogo = {};
    for (const item of ccuRows || []) {
        let lista = ccuPorJogo[item.idJogo];
        if (!lista) {
            lista = [];
            ccuPorJogo[item.idJogo] = lista;
        }
        if (lista.length < 5) {
            lista.push(item.peakCcu);
        }
    }

    return jogosPagina.map((jogo) => {
        const valoresCcu = (ccuPorJogo[jogo.idJogo] || []).filter((v) => v !== null && v !== undefined);
        const ccuBruto = valoresCcu.length > 0
            ? valoresCcu.reduce((acc, v) => acc + Number(v), 0) / valoresCcu.length
            : Number(jogo.peakCcuAtual || 0);
        const ccuMedio = Math.round(ccuBruto / Math.PI);

        const mediaAtual = jogo.mediaHorasAtual;
        const mediaAnterior = mapaMediaAnterior[jogo.idJogo];
        const emAlta = (
            mediaAtual !== null && mediaAtual !== undefined &&
            mediaAnterior !== null && mediaAnterior !== undefined &&
            Number(mediaAtual) > Number(mediaAnterior)
        ) ? 1 : 0;

        return {
            idJogo: jogo.idJogo,
            nome: jogo.nome,
            desenvolvedor: jogo.desenvolvedor,
            preco: jogo.preco,
            dataLancamento: jogo.dataLancamento,
            generos: jogo.generos,
            tags: jogo.tags,
            descricao: jogo.descricao,
            imagem: mapaImagem[jogo.idJogo] !== undefined ? mapaImagem[jogo.idJogo] : null,
            suporteWindows: jogo.suporteWindows,
            suporteMac: jogo.suporteMac,
            suporteLinux: jogo.suporteLinux,
            avgViewers: jogo.avgViewers,
            horasMedias: jogo.horasMedias,
            horasMedianas: jogo.horasMedianas,
            ccuMedio: ccuMedio,
            avaliacaoPct: jogo.avaliacaoPct,
            emAlta: emAlta
        };
    });
}

async function listarPopulares(limit = 5) {
    const { idHistoricoAtual } = await obterHistoricosReferencia();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    const parsedLimit = Number.parseInt(limit, 10);
    const limiteConsulta = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 20) : 5;

    const sql = `
        SELECT
            m.id_jogo AS idJogo,
            m.nome AS nome,
            d.generos AS generos,
            mid.imagem_cabecalho AS imagem,
            COALESCE(mt.peak_CCU, 0) AS peakCcu,
            COALESCE(s.suporte_windows, 0) AS suporteWindows,
            COALESCE(s.suporte_MAC, 0) AS suporteMac,
            COALESCE(s.suporte_linux, 0) AS suporteLinux
        FROM jogo_metricas mt
        JOIN jogo_main m
            ON m.id_jogo = mt.id_jogo AND m.id_historico = mt.id_historico
        LEFT JOIN jogo_detalhes d
            ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo
        LEFT JOIN jogo_midia mid
            ON mid.id_jogo = m.id_jogo AND mid.id_historico = m.id_historico
        LEFT JOIN jogo_suporte s
            ON s.id_jogo = m.id_jogo AND s.id_historico = m.id_historico
        WHERE mt.id_historico = ?
        ORDER BY mt.peak_CCU DESC, mt.qtd_recomendacoes DESC, mt.nota_score DESC, m.id_jogo ASC
        LIMIT ?;
    `;

    return database.executar(sql, [idHistoricoAtual, limiteConsulta]);
}

async function listarLancamentosPorMes({ mes, ano } = {}) {
    const mesParsed = Number.parseInt(mes, 10);
    const anoParsed = Number.parseInt(ano, 10);
    const temMesAnoValidos = (
        Number.isInteger(mesParsed) && mesParsed >= 1 && mesParsed <= 12 &&
        Number.isInteger(anoParsed) && anoParsed >= 1970 && anoParsed <= 2100
    );

    const { idHistoricoAtual } = await obterHistoricosReferencia();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        const agora = new Date();
        return {
            mes: temMesAnoValidos ? mesParsed : (agora.getMonth() + 1),
            ano: temMesAnoValidos ? anoParsed : agora.getFullYear(),
            lancamentos: []
        };
    }

    let mesAlvo = temMesAnoValidos ? mesParsed : null;
    let anoAlvo = temMesAnoValidos ? anoParsed : null;

    if (!temMesAnoValidos) {
        const proxRows = await database.executar(
            `SELECT MONTH(data_lancamento) AS mes, YEAR(data_lancamento) AS ano
             FROM jogo_main
             WHERE id_historico = ? AND data_lancamento >= DATE_FORMAT(CURDATE(), '%Y-%m-01')
             ORDER BY data_lancamento ASC
             LIMIT 1;`,
            [idHistoricoAtual]
        );

        if (proxRows && proxRows.length > 0 && proxRows[0].mes && proxRows[0].ano) {
            mesAlvo = Number(proxRows[0].mes);
            anoAlvo = Number(proxRows[0].ano);
        } else {
            const recRows = await database.executar(
                `SELECT MONTH(data_lancamento) AS mes, YEAR(data_lancamento) AS ano
                 FROM jogo_main
                 WHERE id_historico = ? AND data_lancamento IS NOT NULL
                 ORDER BY data_lancamento DESC
                 LIMIT 1;`,
                [idHistoricoAtual]
            );

            if (recRows && recRows.length > 0 && recRows[0].mes && recRows[0].ano) {
                mesAlvo = Number(recRows[0].mes);
                anoAlvo = Number(recRows[0].ano);
            } else {
                const agora = new Date();
                return {
                    mes: agora.getMonth() + 1,
                    ano: agora.getFullYear(),
                    lancamentos: []
                };
            }
        }
    }

    const sql = `
        SELECT
            m.id_jogo AS idJogo,
            m.nome AS nome,
            DATE_FORMAT(m.data_lancamento, '%Y-%m-%d') AS dataLancamento,
            DAY(m.data_lancamento) AS dia,
            d.generos AS generos,
            mid.imagem_cabecalho AS imagem
        FROM jogo_main m
        LEFT JOIN jogo_metricas mt
            ON mt.id_jogo = m.id_jogo AND mt.id_historico = m.id_historico
        LEFT JOIN jogo_detalhes d
            ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo
        LEFT JOIN jogo_midia mid
            ON mid.id_jogo = m.id_jogo AND mid.id_historico = m.id_historico
        WHERE m.id_historico = ?
          AND YEAR(m.data_lancamento) = ?
          AND MONTH(m.data_lancamento) = ?
        ORDER BY m.data_lancamento ASC, mt.peak_CCU DESC, m.id_jogo ASC
        LIMIT 50;
    `;

    const lancamentos = await database.executar(sql, [idHistoricoAtual, anoAlvo, mesAlvo]);

    return {
        mes: mesAlvo,
        ano: anoAlvo,
        lancamentos: lancamentos || []
    };
}

function calcularDistanciaLevenshtein(a, b) {
    const strA = String(a || "");
    const strB = String(b || "");
    const lenA = strA.length;
    const lenB = strB.length;
    if (lenA === 0) return lenB;
    if (lenB === 0) return lenA;

    let anterior = Array.from({ length: lenB + 1 }, (_, i) => i);
    for (let i = 1; i <= lenA; i++) {
        const atual = [i];
        for (let j = 1; j <= lenB; j++) {
            const custo = strA[i - 1] === strB[j - 1] ? 0 : 1;
            atual[j] = Math.min(
                anterior[j] + 1,
                atual[j - 1] + 1,
                anterior[j - 1] + custo
            );
        }
        anterior = atual;
    }
    return anterior[lenB];
}

function pontuarProximidadeNome(nomeJogo, termoBusca) {
    const nome = String(nomeJogo || "").trim().toLowerCase();
    const termo = String(termoBusca || "").trim().toLowerCase();
    if (!nome || !termo) return Number.MAX_SAFE_INTEGER;

    let prioridade = 4;
    if (nome === termo) prioridade = 0;
    else if (nome.startsWith(termo)) prioridade = 1;
    else if (nome.includes(` ${termo}`)) prioridade = 2;
    else if (nome.includes(termo)) prioridade = 3;

    const pos = nome.indexOf(termo);
    const posicaoScore = pos >= 0 ? pos : 999;
    const dist = calcularDistanciaLevenshtein(nome, termo);
    return prioridade * 10000 + posicaoScore * 100 + dist;
}

async function buscarPorNomeSimilar(termo, limit = 10) {
    const termoLimpo = String(termo || "").trim();
    if (termoLimpo.length < 2) {
        return [];
    }

    const { idHistoricoAtual } = await obterHistoricosReferencia();
    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    const parsedLimit = Number.parseInt(limit, 10);
    const limiteFinal = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 30) : 10;

    const tokens = termoLimpo
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 4);

    if (tokens.length === 0) {
        return [];
    }

    const condicoesTokens = tokens.map(() => "LOWER(COALESCE(m.nome, '')) LIKE LOWER(?)").join(" AND ");
    const paramsTokens = tokens.map((t) => `%${t}%`);

    const sql = `
        SELECT
            m.id_jogo AS idJogo,
            m.nome AS nome,
            d.generos AS generos,
            d.tags AS tags,
            COALESCE(mt.peak_CCU, 0) AS peakCcu
        FROM jogo_main m
        LEFT JOIN jogo_detalhes d
            ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo
        LEFT JOIN jogo_metricas mt
            ON mt.id_jogo = m.id_jogo AND mt.id_historico = m.id_historico
        WHERE m.id_historico = ?
          AND ${condicoesTokens}
        ORDER BY
            CASE
                WHEN LOWER(TRIM(m.nome)) = LOWER(?) THEN 0
                WHEN LOWER(TRIM(m.nome)) LIKE LOWER(?) THEN 1
                WHEN LOWER(TRIM(m.nome)) LIKE LOWER(?) THEN 2
                WHEN LOWER(TRIM(m.nome)) LIKE LOWER(?) THEN 3
                ELSE 4
            END ASC,
            LOCATE(LOWER(?), LOWER(m.nome)) ASC,
            ABS(CHAR_LENGTH(m.nome) - CHAR_LENGTH(?)) ASC,
            COALESCE(mt.peak_CCU, 0) DESC,
            m.nome ASC
        LIMIT 60;
    `;

    const params = [
        idHistoricoAtual,
        ...paramsTokens,
        termoLimpo,
        `${termoLimpo}%`,
        `% ${termoLimpo}%`,
        `%${termoLimpo}%`,
        termoLimpo,
        termoLimpo
    ];

    const linhas = await database.executar(sql, params);
    const ordenados = (linhas || []).slice().sort((a, b) => {
        const diffScore = pontuarProximidadeNome(a.nome, termoLimpo) - pontuarProximidadeNome(b.nome, termoLimpo);
        if (diffScore !== 0) return diffScore;
        return Number(b.peakCcu || 0) - Number(a.peakCcu || 0);
    });

    const vistos = new Set();
    const resultado = [];
    for (const item of ordenados) {
        const chave = String(item.nome || "").trim().toLowerCase();
        if (!chave || vistos.has(chave)) continue;
        vistos.add(chave);
        resultado.push({
            idJogo: item.idJogo,
            nome: item.nome,
            generos: item.generos || null,
            tags: item.tags || null
        });
        if (resultado.length >= limiteFinal) break;
    }

    return resultado;
}

async function buscarPorId(idJogo) {
    const idParsed = Number.parseInt(idJogo, 10);
    if (!Number.isInteger(idParsed) || idParsed <= 0) {
        return null;
    }

    const { idHistoricoAtual } = await obterHistoricosReferencia();

    const camposSelect = `
        SELECT
            m.id_jogo AS idJogo,
            m.id_historico AS idHistorico,
            m.nome AS nome,
            m.desenvolvedor AS desenvolvedor,
            m.idade_minima AS idadeMinima,
            m.proprietarios_estimados AS proprietariosEstimados,
            m.preco AS preco,
            DATE_FORMAT(m.data_lancamento, '%d/%m/%Y') AS dataLancamento,
            d.generos AS generos,
            d.tags AS tags,
            d.descricao AS descricao,
            d.categorias AS categorias,
            aux.site_oficial AS siteOficial,
            aux.desconto_pct AS descontoPct,
            mid.imagem_cabecalho AS imagem,
            COALESCE(mt.peak_CCU, 0) AS peakCcu,
            ROUND((COALESCE(mt.peak_CCU, 0) / 100.0) / PI(), 0) AS avgViewers,
            mt.avaliacoes_positivas AS avaliacoesPositivas,
            mt.avaliacoes_negativas AS avaliacoesNegativas,
            ROUND(
                COALESCE(
                    mt.taxa_aprovacao,
                    (mt.avaliacoes_positivas * 100.0) / NULLIF(mt.avaliacoes_positivas + mt.avaliacoes_negativas, 0),
                    0
                ),
                0
            ) AS taxaAprovacao,
            mt.qtd_conquistas AS qtdConquistas,
            COALESCE(pt.mediana_horas_total, 0) AS horasMedianas,
            s.suporte_windows AS suporteWindows,
            s.suporte_MAC AS suporteMac,
            s.suporte_linux AS suporteLinux,
            s.idiomas_suportados AS idiomasSuportados
        FROM jogo_main m
        LEFT JOIN jogo_detalhes d
            ON d.id_historico = m.id_historico AND d.id_jogo = m.id_jogo
        LEFT JOIN jogo_auxiliar aux
            ON aux.id_jogo = m.id_jogo AND aux.id_historico = m.id_historico
        LEFT JOIN jogo_midia mid
            ON mid.id_jogo = m.id_jogo AND mid.id_historico = m.id_historico
        LEFT JOIN jogo_metricas mt
            ON mt.id_jogo = m.id_jogo AND mt.id_historico = m.id_historico
        LEFT JOIN jogo_playtime pt
            ON pt.id_jogo = m.id_jogo AND pt.id_historico = m.id_historico
        LEFT JOIN jogo_suporte s
            ON s.id_jogo = m.id_jogo AND s.id_historico = m.id_historico
    `;

    let linhas = null;
    if (idHistoricoAtual !== null && idHistoricoAtual !== undefined) {
        linhas = await database.executar(
            `${camposSelect} WHERE m.id_historico = ? AND m.id_jogo = ? LIMIT 1;`,
            [idHistoricoAtual, idParsed]
        );
    }

    if (!linhas || linhas.length === 0) {
        linhas = await database.executar(
            `${camposSelect} WHERE m.id_jogo = ? ORDER BY m.id_historico DESC LIMIT 1;`,
            [idParsed]
        );
    }

    if (!linhas || linhas.length === 0) {
        return null;
    }

    const idHistoricoUsado = linhas[0].idHistorico;
    const peakCcuRef = Number(linhas[0].peakCcu || 0);
    const rankRows = await database.executar(
        `SELECT COUNT(*) + 1 AS posicao
         FROM jogo_metricas
         WHERE id_historico = ?
           AND peak_CCU > ?;`,
        [idHistoricoUsado, peakCcuRef]
    );
    const rank = rankRows && rankRows[0] ? rankRows[0].posicao : null;

    return montarDetalheJogo(linhas[0], rank);
}

function faixaAprovacaoSteam(taxa, totalAvaliacoes) {
    if (taxa === null || taxa === undefined || totalAvaliacoes === 0) {
        return "Sem avaliações";
    }
    if (taxa >= 95) return "Extremamente positivo";
    if (taxa >= 80) return "Muito positivo";
    if (taxa >= 70) return "Positivo";
    if (taxa >= 40) return "Neutro";
    if (taxa >= 20) return "Negativo";
    return "Muito negativo";
}

function classificacaoIndicativa(idadeMinima) {
    if (idadeMinima === null || idadeMinima === undefined) return "—";
    if (Number(idadeMinima) <= 0) return "Livre";
    return `${idadeMinima} anos`;
}

function formatarJogadores(proprietarios) {
    const n = Number(proprietarios);
    if (!Number.isFinite(n) || n <= 0) return "—";
    if (n >= 1000000) {
        const milhoes = Math.round(n / 1000000);
        return `${milhoes} milhões+`;
    }
    if (n >= 1000) {
        const milhares = Math.round(n / 1000);
        return `${milhares} mil+`;
    }
    return String(n);
}

function montarListaPlataformas(suporteWindows, suporteMac, suporteLinux) {
    const lista = [];
    if (suporteWindows === 1) lista.push("PC (Windows)");
    if (suporteMac === 1) lista.push("Mac");
    if (suporteLinux === 1) lista.push("Linux");
    return lista;
}

function formatarListaTexto(valor) {
    if (!valor || String(valor).trim() === "") {
        return null;
    }
    return String(valor)
        .replace(/^[\s\[\]]+|[\s\[\]]+$/g, "")
        .split(",")
        .map((item) => item.replace(/[\[\]'"]/g, "").trim())
        .filter((item) => item !== "")
        .join(", ");
}

function montarListaIdiomas(idiomasSuportados) {
    if (!idiomasSuportados || String(idiomasSuportados).trim() === "") {
        return [];
    }
    return String(idiomasSuportados)
        .replace(/^[\s\[\]]+|[\s\[\]]+$/g, "")
        .split(",")
        .map((i) => i.replace(/[\[\]'"]/g, "").trim())
        .filter((i) => i !== "");
}

function montarDetalheJogo(linha, rank) {
    const positivas = linha.avaliacoesPositivas !== null && linha.avaliacoesPositivas !== undefined
        ? Number(linha.avaliacoesPositivas) : null;
    const negativas = linha.avaliacoesNegativas !== null && linha.avaliacoesNegativas !== undefined
        ? Number(linha.avaliacoesNegativas) : null;
    const totalAvaliacoes = (positivas || 0) + (negativas || 0);
    const taxa = linha.taxaAprovacao !== null && linha.taxaAprovacao !== undefined
        ? Number(linha.taxaAprovacao) : null;

    const precoNumero = linha.preco !== null && linha.preco !== undefined ? Number(linha.preco) : null;

    return {
        idJogo: linha.idJogo,
        nome: linha.nome,
        desenvolvedor: linha.desenvolvedor,
        descricao: linha.descricao,
        imagem: linha.imagem,
        genero: formatarListaTexto(linha.generos),
        tags: formatarListaTexto(linha.tags),
        dataLancamento: linha.dataLancamento,
        siteOficial: linha.siteOficial,
        qtdConquistas: linha.qtdConquistas,
        preco: precoNumero,
        descontoPct: linha.descontoPct,
        classificacaoIndicativa: classificacaoIndicativa(linha.idadeMinima),
        jogadoresEstimados: formatarJogadores(linha.proprietariosEstimados),
        avgViewers: Number(linha.avgViewers) || 0,
        ccuMedio: Number(linha.peakCcu) || 0,
        horasMedianas: Number(linha.horasMedianas) || 0,
        taxaAprovacao: taxa,
        avaliacaoTexto: faixaAprovacaoSteam(taxa, totalAvaliacoes),
        avaliacoesPositivas: positivas,
        avaliacoesNegativas: negativas,
        rank: rank,
        plataformas: montarListaPlataformas(linha.suporteWindows, linha.suporteMac, linha.suporteLinux),
        idiomas: montarListaIdiomas(linha.idiomasSuportados)
    };
}

module.exports = {
    obterHistoricosReferencia,
    listarJogos,
    listarPopulares,
    listarLancamentosPorMes,
    buscarPorNomeSimilar,
    buscarPorId
};
