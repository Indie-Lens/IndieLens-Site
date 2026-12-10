var logModel = require("../models/logModel");

function parseIdPositivo(valor) {
    const parsed = Number.parseInt(valor, 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function textoLimitado(valor, maxLen) {
    if (typeof valor !== "string") return "";
    return valor.trim().replace(/\s+/g, " ").slice(0, maxLen);
}

function registrarLog(req, res) {
    const body = req.body || {};
    const idUsuario = parseIdPositivo(body.idUsuario ?? body.idUsuarioServer);
    const idSessao = parseIdPositivo(body.idSessao ?? body.idSessaoServer);
    const tipoEvento = textoLimitado(body.tipoEvento ?? body.tipo_evento ?? "CLIQUE", 50) || "CLIQUE";
    const descricaoEvento = textoLimitado(body.descricaoEvento ?? body.descricao_evento ?? "", 200);

    if (!idUsuario) {
        return res.status(400).json({ mensagem: "idUsuario inválido ou ausente." });
    }
    if (!descricaoEvento) {
        return res.status(400).json({ mensagem: "descricaoEvento é obrigatória." });
    }

    logModel.registrarLog({
        idUsuario,
        idSessao,
        tipoEvento,
        descricaoEvento
    })
        .then(function (resultado) {
            if (!resultado) {
                return res.status(404).json({ mensagem: "Usuário não encontrado." });
            }
            res.status(201).json(resultado);
        })
        .catch(function (erro) {
            console.error("Erro ao registrar log de usuário:", erro);
            res.status(500).json({ mensagem: erro.sqlMessage || "Erro ao registrar log de usuário." });
        });
}

function iniciarSessao(req, res) {
    const body = req.body || {};
    const idUsuario = parseIdPositivo(body.idUsuario ?? body.idUsuarioServer);

    if (!idUsuario) {
        return res.status(400).json({ mensagem: "idUsuario inválido ou ausente." });
    }

    logModel.iniciarSessao(idUsuario)
        .then(function (idSessao) {
            if (!idSessao) {
                return res.status(404).json({ mensagem: "Usuário não encontrado." });
            }
            res.status(201).json({ idSessao, idUsuario });
        })
        .catch(function (erro) {
            console.error("Erro ao iniciar sessão do usuário:", erro);
            res.status(500).json({ mensagem: erro.sqlMessage || "Erro ao iniciar sessão." });
        });
}

function encerrarSessao(req, res) {
    const body = req.body || {};
    const idUsuario = parseIdPositivo(body.idUsuario ?? body.idUsuarioServer);
    const idSessao = parseIdPositivo(body.idSessao ?? body.idSessaoServer);

    if (!idUsuario) {
        return res.status(400).json({ mensagem: "idUsuario inválido ou ausente." });
    }

    logModel.encerrarSessao(idUsuario, idSessao)
        .then(function () {
            res.status(200).json({ mensagem: "Sessão encerrada com sucesso." });
        })
        .catch(function (erro) {
            console.error("Erro ao encerrar sessão do usuário:", erro);
            res.status(500).json({ mensagem: erro.sqlMessage || "Erro ao encerrar sessão." });
        });
}

function listarPorUsuario(req, res) {
    const idUsuario = parseIdPositivo(req.params.idUsuario);
    if (!idUsuario) {
        return res.status(400).json({ mensagem: "idUsuario inválido." });
    }

    const limiteParam = Number.parseInt(req.query.limite, 10);
    const limite = Number.isInteger(limiteParam) && limiteParam > 0 ? Math.min(limiteParam, 500) : 100;

    logModel.listarPorUsuario(idUsuario, limite)
        .then(function (resultado) {
            res.status(200).json(resultado);
        })
        .catch(function (erro) {
            console.error("Erro ao listar logs do usuário:", erro);
            res.status(500).json({ mensagem: erro.sqlMessage || "Erro ao listar logs." });
        });
}

function listarSessoesPorUsuario(req, res) {
    const idUsuario = parseIdPositivo(req.params.idUsuario);
    if (!idUsuario) {
        return res.status(400).json({ mensagem: "idUsuario inválido." });
    }

    const limiteParam = Number.parseInt(req.query.limite, 10);
    const limite = Number.isInteger(limiteParam) && limiteParam > 0 ? Math.min(limiteParam, 100) : 20;

    logModel.listarSessoesPorUsuario(idUsuario, limite)
        .then(function (resultado) {
            res.status(200).json(resultado);
        })
        .catch(function (erro) {
            console.error("Erro ao listar sessões do usuário:", erro);
            res.status(500).json({ mensagem: erro.sqlMessage || "Erro ao listar sessões." });
        });
}

module.exports = {
    registrarLog,
    iniciarSessao,
    encerrarSessao,
    listarPorUsuario,
    listarSessoesPorUsuario
};
