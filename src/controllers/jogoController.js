var jogoModel = require("../models/jogoModel");

function parseInteiroPositivo(valor, padrao, min, max) {
    var parsed = Number.parseInt(valor, 10);
    if (Number.isNaN(parsed)) return padrao;
    if (parsed < min) return min;
    if (max !== undefined && parsed > max) return max;
    return parsed;
}

function listar(req, res) {
    var busca = typeof req.query.busca === "string" ? req.query.busca : "";
    var genero = typeof req.query.genero === "string" ? req.query.genero : "";
    var plataforma = typeof req.query.plataforma === "string" ? req.query.plataforma : "";
    var ordem = typeof req.query.ordem === "string" ? req.query.ordem : "viewers";
    var limit = parseInteiroPositivo(req.query.limit, 20, 1, 100);
    var offset = parseInteiroPositivo(req.query.offset, 0, 0);

    var filtros = {
        busca: busca,
        genero: genero,
        plataforma: plataforma,
        ordem: ordem,
        limit: limit + 1,
        offset: offset
    };

    jogoModel.listarJogos(filtros)
        .then(function (rows) {
            var lista = rows || [];
            var temMais = lista.length > limit;
            var jogos = lista.slice(0, limit);

            res.json({
                jogos: jogos,
                temMais: temMais,
                limit: limit,
                offset: offset
            });
        })
        .catch(function (erro) {
            console.error("Erro ao listar jogos:", erro);
            res.status(500).json({ erro: erro.sqlMessage || erro.message || "Erro ao listar jogos" });
        });
}

function populares(req, res) {
    var limit = parseInteiroPositivo(req.query.limit, 5, 1, 20);

    jogoModel.listarPopulares(limit)
        .then(function (rows) {
            res.json({ jogos: rows || [] });
        })
        .catch(function (erro) {
            console.error("Erro ao listar jogos populares:", erro);
            res.status(500).json({ erro: erro.sqlMessage || erro.message || "Erro ao listar jogos populares" });
        });
}

function lancamentos(req, res) {
    jogoModel.listarLancamentosPorMes({
        mes: req.query.mes,
        ano: req.query.ano
    })
        .then(function (resultado) {
            res.json(resultado);
        })
        .catch(function (erro) {
            console.error("Erro ao listar lançamentos:", erro);
            res.status(500).json({ erro: erro.sqlMessage || erro.message || "Erro ao listar lançamentos" });
        });
}

function buscarPorId(req, res) {
    var idJogo = parseInteiroPositivo(req.params.id, 0, 1);
    if (!idJogo) {
        return res.status(400).json({ erro: "id do jogo inválido" });
    }

    jogoModel.buscarPorId(idJogo)
        .then(function (jogo) {
            if (!jogo) {
                return res.status(404).json({ erro: "Jogo não encontrado" });
            }
            res.json(jogo);
        })
        .catch(function (erro) {
            console.error("Erro ao buscar jogo:", erro);
            res.status(500).json({ erro: erro.sqlMessage || erro.message || "Erro ao buscar jogo" });
        });
}

module.exports = {
    listar,
    populares,
    lancamentos,
    buscarPorId
};
