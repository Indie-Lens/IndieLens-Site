var database = require("../database/config");

var cacheOpcoesCatalogo = {
    idHistorico: null,
    tags: [],
    generos: []
};

function normalizarTextoOpcao(texto) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function extrairTermosCatalogo(textoBruto) {
    if (!textoBruto) return [];
    return String(textoBruto)
        .replace(/^[\s\[\]]+|[\s\[\]]+$/g, "")
        .split(",")
        .map(function (item) {
            return item.replace(/[\[\]'"]/g, "").trim();
        })
        .filter(Boolean);
}

function agregarTermosOrdenados(rows, campo) {
    var contagem = new Map();

    for (var i = 0; i < rows.length; i++) {
        var termos = extrairTermosCatalogo(rows[i][campo]);
        var vistosNoJogo = new Set();

        for (var j = 0; j < termos.length; j++) {
            var termo = termos[j];
            var chave = normalizarTextoOpcao(termo);
            if (!chave || vistosNoJogo.has(chave)) continue;
            vistosNoJogo.add(chave);

            var atual = contagem.get(chave);
            if (atual) {
                atual.total += 1;
            } else {
                contagem.set(chave, {
                    nome: termo,
                    chave: chave,
                    total: 1
                });
            }
        }
    }

    return Array.from(contagem.values()).sort(function (a, b) {
        return b.total - a.total || a.nome.localeCompare(b.nome, "pt-BR");
    });
}

async function obterOpcoesCatalogo(tipo, busca, limite) {
    var tipoNormalizado = tipo === "generos" ? "generos" : "tags";
    var limiteNum = Math.min(50, Math.max(1, Number(limite) || 20));
    var regRows = await database.executar("SELECT MAX(id_historico) AS idHistoricoAtual FROM historico_base;");
    var idHistoricoAtual = regRows && regRows[0] ? regRows[0].idHistoricoAtual : null;

    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    if (cacheOpcoesCatalogo.idHistorico !== idHistoricoAtual) {
        var detalhesRows = await database.executar(
            "SELECT tags, generos FROM jogo_detalhes WHERE id_historico = ?;",
            [idHistoricoAtual]
        ) || [];

        cacheOpcoesCatalogo = {
            idHistorico: idHistoricoAtual,
            tags: agregarTermosOrdenados(detalhesRows, "tags"),
            generos: agregarTermosOrdenados(detalhesRows, "generos")
        };
    }

    var lista = cacheOpcoesCatalogo[tipoNormalizado] || [];
    var buscaNorm = normalizarTextoOpcao(busca);

    if (!buscaNorm) {
        return lista.slice(0, limiteNum).map(function (item) {
            return { nome: item.nome, total: item.total };
        });
    }

    var prefixo = [];
    var contem = [];
    for (var i = 0; i < lista.length; i++) {
        var item = lista[i];
        if (item.chave.startsWith(buscaNorm)) {
            prefixo.push(item);
        } else if (item.chave.includes(buscaNorm)) {
            contem.push(item);
        }
    }

    return prefixo.concat(contem).slice(0, limiteNum).map(function (item) {
        return { nome: item.nome, total: item.total };
    });
}

function cadastrar(idUsuario, nome, preco, data, tag, genero) {
    var instrucaoSql = `
        INSERT INTO projeto_simulacao
        (id_usuario, nome_projeto, preco_estimado, data_lancamento, tags, generos, data_simulacao)
        VALUES (?, ?, ?, ?, ?, ?, NOW());
    `;
    return database.executar(instrucaoSql, [idUsuario, nome, preco, data, tag, genero]);
}

function listar(idUsuario) {
    var instrucaoSql = `
        SELECT id_simulacao AS id,
               id_usuario AS idUsuario,
               nome_projeto AS nome,
               preco_estimado AS preco,
               DATE_FORMAT(data_lancamento, '%Y-%m-%d') AS data,
               DATE_FORMAT(data_simulacao, '%Y-%m-%d') AS dataCriacao,
               tags AS tag,
               generos AS genero
        FROM projeto_simulacao
        WHERE id_usuario = ?
        ORDER BY id_simulacao DESC;
    `;
    return database.executar(instrucaoSql, [idUsuario]);
}

function atualizar(id, nome, preco, data, tag, genero) {
    var instrucaoSql = `
        UPDATE projeto_simulacao
        SET nome_projeto = ?,
            preco_estimado = ?,
            data_lancamento = ?,
            tags = ?,
            generos = ?
        WHERE id_simulacao = ?;
    `;
    return database.executar(instrucaoSql, [nome, preco, data, tag, genero, id]);
}

async function jogos_semelhantes(genero, tag) {
    var regRows = await database.executar("SELECT MAX(id_historico) AS idHistoricoAtual FROM historico_base;");
    var idHistoricoAtual = regRows && regRows[0] ? regRows[0].idHistoricoAtual : null;

    if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
        return [];
    }

    var condicoes = [];
    var parametros = [idHistoricoAtual];

    if (genero) {
        condicoes.push("d.generos LIKE ?");
        parametros.push(`%${genero}%`);
    }

    if (tag) {
        condicoes.push("d.tags LIKE ?");
        parametros.push(`%${tag}%`);
    }

    var filtro = condicoes.length > 0 ? `AND (${condicoes.join(" OR ")})` : "";

    var instrucaoSql = `
        SELECT m.nome,
               m.preco,
               DATE_FORMAT(m.data_lancamento, '%Y-%m-%d') AS data,
               LEFT(d.descricao, 120) AS descricao,
               d.generos AS genero,
               d.tags AS tag
        FROM jogo_main m
        JOIN jogo_detalhes d
          ON d.id_jogo = m.id_jogo AND d.id_historico = m.id_historico
        LEFT JOIN jogo_metricas mt
          ON mt.id_jogo = m.id_jogo AND mt.id_historico = m.id_historico
        WHERE m.id_historico = ?
          ${filtro}
        ORDER BY mt.avaliacoes_positivas DESC
        LIMIT 3;
    `;
    return database.executar(instrucaoSql, parametros);
}

function deletar(id) {
    return database
        .executar("DELETE FROM avaliacao_simulacao WHERE id_simulacao = ?;", [id])
        .then(function () {
            return database.executar("DELETE FROM projeto_simulacao WHERE id_simulacao = ?;", [id]);
        });
}

function buscarAvaliacao(idSimulacao, idUsuario) {
    var instrucaoSql = `
        SELECT id_usuario AS idUsuario,
               id_simulacao AS idSimulacao,
               COALESCE(positiva, 0) AS positiva,
               COALESCE(negativa, 0) AS negativa,
               comentarios
        FROM avaliacao_simulacao
        WHERE id_simulacao = ? AND id_usuario = ?
        LIMIT 1;
    `;
    return database.executar(instrucaoSql, [idSimulacao, idUsuario]);
}

function listarAvaliacoes(idUsuario) {
    var instrucaoSql = `
        SELECT a.id_usuario AS idUsuario,
               a.id_simulacao AS idSimulacao,
               p.nome_projeto AS nomeProjeto,
               COALESCE(a.positiva, 0) AS positiva,
               COALESCE(a.negativa, 0) AS negativa,
               a.comentarios
        FROM avaliacao_simulacao a
        JOIN projeto_simulacao p ON p.id_simulacao = a.id_simulacao
        WHERE a.id_usuario = ?
        ORDER BY a.id_simulacao DESC;
    `;
    return database.executar(instrucaoSql, [idUsuario]);
}

function salvarAvaliacao(idSimulacao, idUsuario, positiva, negativa, comentarios) {
    var instrucaoSql = `
        INSERT INTO avaliacao_simulacao (id_usuario, id_simulacao, positiva, negativa, comentarios)
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            positiva = VALUES(positiva),
            negativa = VALUES(negativa),
            comentarios = VALUES(comentarios);
    `;
    return database.executar(instrucaoSql, [
        idUsuario,
        idSimulacao,
        positiva ? 1 : 0,
        negativa ? 1 : 0,
        comentarios
    ]);
}

function deletarAvaliacao(idSimulacao, idUsuario) {
    var instrucaoSql = `
        DELETE FROM avaliacao_simulacao
        WHERE id_simulacao = ? AND id_usuario = ?;
    `;
    return database.executar(instrucaoSql, [idSimulacao, idUsuario]);
}

module.exports = {
    listar,
    cadastrar,
    atualizar,
    jogos_semelhantes,
    deletar,
    obterOpcoesCatalogo,
    buscarAvaliacao,
    listarAvaliacoes,
    salvarAvaliacao,
    deletarAvaliacao
};
