var database = require("../database/config");

/**
 * Inicia uma nova sessão para o usuário, encerrando eventuais sessões anteriores abertas,
 * e registra o evento inicial de acesso à sessão em log_usuario.
 */
function iniciarSessao(idUsuario) {
    return database.executarTransacao(async function (executarNaConexao) {
        const usuarios = await executarNaConexao(
            `SELECT id_usuario FROM usuario WHERE id_usuario = ? LIMIT 1;`,
            [idUsuario]
        );
        if (!usuarios || usuarios.length === 0) {
            return null;
        }

        await executarNaConexao(
            `UPDATE sessao_usuario
             SET fim_sessao = NOW()
             WHERE id_usuario = ? AND fim_sessao IS NULL;`,
            [idUsuario]
        );

        const resSessao = await executarNaConexao(
            `INSERT INTO sessao_usuario (id_usuario) VALUES (?);`,
            [idUsuario]
        );
        const idSessao = resSessao.insertId;

        await executarNaConexao(
            `INSERT INTO log_usuario (id_sessao, id_usuario, tipo_evento, data_log, descricao_evento)
             VALUES (?, ?, ?, NOW(), ?);`,
            [idSessao, idUsuario, "SESSAO", "Usuário acessou a sessão (login)"]
        );

        return idSessao;
    });
}

/**
 * Encerra a sessão ativa informada (ou todas as sessões abertas do usuário).
 */
function encerrarSessao(idUsuario, idSessao) {
    if (idSessao) {
        return database.executar(
            `UPDATE sessao_usuario
             SET fim_sessao = NOW()
             WHERE id_sessao = ? AND id_usuario = ? AND fim_sessao IS NULL;`,
            [idSessao, idUsuario]
        );
    }

    return database.executar(
        `UPDATE sessao_usuario
         SET fim_sessao = NOW()
         WHERE id_usuario = ? AND fim_sessao IS NULL;`,
        [idUsuario]
    );
}

async function obterOuCriarSessaoAtiva(executarNaConexao, idUsuario, idSessaoInformada, reutilizarEncerrada) {
    const usuarios = await executarNaConexao(
        `SELECT id_usuario FROM usuario WHERE id_usuario = ? LIMIT 1;`,
        [idUsuario]
    );
    if (!usuarios || usuarios.length === 0) {
        return null;
    }

    if (idSessaoInformada) {
        const sessaoInformada = await executarNaConexao(
            `SELECT id_sessao, fim_sessao
             FROM sessao_usuario
             WHERE id_sessao = ? AND id_usuario = ?
             LIMIT 1;`,
            [idSessaoInformada, idUsuario]
        );
        if (sessaoInformada && sessaoInformada.length > 0) {
            if (sessaoInformada[0].fim_sessao === null || reutilizarEncerrada) {
                return Number(sessaoInformada[0].id_sessao);
            }
        }
    }

    const sessaoAberta = await executarNaConexao(
        `SELECT id_sessao
         FROM sessao_usuario
         WHERE id_usuario = ? AND fim_sessao IS NULL
         ORDER BY id_sessao DESC
         LIMIT 1;`,
        [idUsuario]
    );
    if (sessaoAberta && sessaoAberta.length > 0) {
        return Number(sessaoAberta[0].id_sessao);
    }

    const novaSessao = await executarNaConexao(
        `INSERT INTO sessao_usuario (id_usuario) VALUES (?);`,
        [idUsuario]
    );
    return novaSessao.insertId;
}

/**
 * Registra um evento em log_usuario vinculado à sessão ativa do usuário.
 */
function registrarLog(dados) {
    const reutilizarEncerrada = dados.tipoEvento === "SESSAO";

    return database.executarTransacao(async function (executarNaConexao) {
        const idSessaoFinal = await obterOuCriarSessaoAtiva(
            executarNaConexao,
            dados.idUsuario,
            dados.idSessao,
            reutilizarEncerrada
        );
        if (!idSessaoFinal) {
            return null;
        }

        const resLog = await executarNaConexao(
            `INSERT INTO log_usuario (id_sessao, id_usuario, tipo_evento, data_log, descricao_evento)
             VALUES (?, ?, ?, NOW(), ?);`,
            [idSessaoFinal, dados.idUsuario, dados.tipoEvento, dados.descricaoEvento]
        );

        return {
            idLog: resLog.insertId,
            idSessao: idSessaoFinal,
            idUsuario: dados.idUsuario,
            tipoEvento: dados.tipoEvento,
            descricaoEvento: dados.descricaoEvento
        };
    });
}

function listarPorUsuario(idUsuario, limite) {
    return database.executar(
        `SELECT
            id_log,
            id_sessao,
            id_usuario,
            tipo_evento,
            data_log,
            descricao_evento
         FROM log_usuario
         WHERE id_usuario = ?
         ORDER BY data_log DESC, id_log DESC
         LIMIT ?;`,
        [idUsuario, limite]
    );
}

function listarSessoesPorUsuario(idUsuario, limite) {
    return database.executar(
        `SELECT
            id_sessao,
            id_usuario,
            inicio_sessao,
            fim_sessao
         FROM sessao_usuario
         WHERE id_usuario = ?
         ORDER BY inicio_sessao DESC, id_sessao DESC
         LIMIT ?;`,
        [idUsuario, limite]
    );
}

module.exports = {
    iniciarSessao,
    encerrarSessao,
    registrarLog,
    listarPorUsuario,
    listarSessoesPorUsuario
};
