var dashboardModel = require("../models/dashboardModel");

function responder(promessa, res) {
    promessa
        .then(function (resultado) {
            res.json(resultado);
        })
        .catch(function (erro) {
            console.log(erro);
            res.status(500).json(erro.sqlMessage || erro.message);
        });
}

function destaque(req, res) {
    dashboardModel.jogoDestaque({
        indice: req.query.indice,
        excluirId: req.query.excluirId
    })
        .then(function (resultado) {
            res.json(resultado && resultado.length > 0 ? resultado[0] : {});
        })
        .catch(function (erro) {
            console.log(erro);
            res.status(500).json(erro.sqlMessage || erro.message);
        });
}

function indicadores(req, res) {
    dashboardModel.indicadores({
        idStreamer: req.query.idStreamer,
        idUsuario: req.query.idUsuario
    })
        .then(function (resultado) {
            res.json(resultado && resultado[0] ? resultado[0] : { jogosEmAlta: 0, emPromocao: 0, aSuaCara: 0, lancamentos: 0 });
        })
        .catch(function (erro) {
            console.log(erro);
            res.status(500).json(erro.sqlMessage || erro.message);
        });
}

function lista(req, res) {
    var tipo = req.params.tipo;

    if (tipo === "alta") {
        return responder(dashboardModel.listaEmAlta(), res);
    }
    if (tipo === "promocao") {
        return responder(dashboardModel.listaPromocao(), res);
    }
    if (tipo === "perfil") {
        return responder(dashboardModel.listaPerfil({
            idStreamer: req.query.idStreamer,
            idUsuario: req.query.idUsuario
        }), res);
    }
    if (tipo === "lancamentos") {
        return responder(dashboardModel.listaLancamentos(), res);
    }
    return res.status(400).send("tipo inválido. Use: alta, promocao, perfil ou lancamentos.");
}

function graficoCcu(req, res) {
    responder(dashboardModel.graficoCcu(), res);
}

function graficoTags(req, res) {
    responder(dashboardModel.graficoTags(), res);
}

function graficoEngajamento(req, res) {
    responder(dashboardModel.graficoEngajamento(), res);
}

function graficoOportunidade(req, res) {
    responder(dashboardModel.graficoOportunidade(), res);
}

function graficoPerfil(req, res) {
    var idStreamer = req.query.idStreamer;
    var idUsuario = req.query.idUsuario;
    responder(dashboardModel.graficoPerfil(idStreamer, idUsuario), res);
}

function leadGeral(req, res) {
    var genero = typeof req.query.genero === "string" ? req.query.genero : "Todos";
    var idUsuario = req.query.idUsuario;
    responder(dashboardModel.leadGeral(genero, idUsuario), res);
}

function leadEspecifico(req, res) {
    var genero = typeof req.query.genero === "string" ? req.query.genero.trim() : "";
    var preco = Number(req.query.preco);
    var margem = req.query.margem !== undefined ? Number(req.query.margem) : 30;

    if (!genero) {
        return res.status(400).json({ erro: "Gênero é obrigatório." });
    }
    if (!Number.isFinite(preco) || preco <= 0) {
        return res.status(400).json({ erro: "Preço válido maior que zero é obrigatório." });
    }
    if (!Number.isFinite(margem) || margem < 0 || margem > 100) {
        return res.status(400).json({ erro: "Margem deve estar entre 0 e 100." });
    }

    responder(dashboardModel.leadEspecifico({ genero, preco, margem }), res);
}

module.exports = {
    destaque,
    indicadores,
    lista,
    graficoCcu,
    graficoTags,
    graficoEngajamento,
    graficoOportunidade,
    graficoPerfil,
    leadGeral,
    leadEspecifico
};
