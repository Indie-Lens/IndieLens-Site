var database = require("../database/config");

function buscarPorEmail(email) {
    let instrucaoSQL = `SELECT id_usuario, email FROM usuario WHERE LOWER(email) = LOWER(?) LIMIT 1;`;
    return database.executar(instrucaoSQL, [email]);
}

function cadastrar(dados) {
    console.log(`Realizando cadastro de usuário: Nome: ${dados.nome}, Email: ${dados.email}, Tipo: ${dados.tipoUsuario}`);

    return database.executarTransacao(async function (executarNaConexao) {
        const resUsuario = await executarNaConexao(
            `INSERT INTO usuario (tipo_usuario, nome, email, senha) VALUES (?, ?, ?, ?);`,
            [dados.tipoUsuario, dados.nome, dados.email, dados.senha]
        );
        const idUsuario = resUsuario.insertId;

        await executarNaConexao(
            `INSERT INTO configuracao (id_usuario) VALUES (?);`,
            [idUsuario]
        );

        let idStreamer = null;
        let idCorporacao = null;

        if (dados.tipoUsuario === "STREAMER") {
            const resStreamer = await executarNaConexao(
                `INSERT INTO streamer (id_usuario, nickname, nome_twitch, url_canal) VALUES (?, ?, ?, ?);`,
                [idUsuario, dados.nickname, dados.nomeTwitch, dados.urlCanal]
            );
            idStreamer = resStreamer.insertId;
        } else if (dados.tipoUsuario === "LEAD") {
            const resCorp = await executarNaConexao(
                `INSERT INTO corporacao (id_usuario, nome_studio, url_studio, tipo_jogo) VALUES (?, ?, ?, ?);`,
                [idUsuario, dados.nomeEstudio, dados.urlEstudio, dados.tipoJogo]
            );
            idCorporacao = resCorp.insertId;
        }

        return {
            idUsuario,
            tipoUsuario: dados.tipoUsuario,
            idStreamer,
            idCorporacao
        };
    });
}

function autenticar(email, senha) {
    console.log(`Realizando validação de login: Email: ${email}`);

    let instrucaoSQL = `
        SELECT
            u.id_usuario,
            u.tipo_usuario,
            u.nome,
            u.email,
            s.id_streamer,
            s.nickname,
            s.nome_twitch,
            s.url_canal,
            c.id_corporacao,
            c.nome_studio,
            c.url_studio,
            c.tipo_jogo
        FROM usuario u
        LEFT JOIN streamer s ON s.id_usuario = u.id_usuario
        LEFT JOIN corporacao c ON c.id_usuario = u.id_usuario
        WHERE LOWER(u.email) = LOWER(?) AND u.senha = ?;
    `;
    return database.executar(instrucaoSQL, [email, senha]);
}

module.exports = {
    buscarPorEmail,
    cadastrar,
    autenticar
};
