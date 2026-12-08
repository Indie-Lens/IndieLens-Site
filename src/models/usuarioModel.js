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

            if (Array.isArray(dados.jogosFavoritos) && dados.jogosFavoritos.length > 0) {
                const placeholders = dados.jogosFavoritos.map(() => "?").join(", ");
                const jogosExistentes = await executarNaConexao(
                    `SELECT DISTINCT id_jogo FROM jogo_main WHERE id_jogo IN (${placeholders});`,
                    dados.jogosFavoritos
                );
                const idsValidos = new Set((jogosExistentes || []).map((row) => Number(row.id_jogo)));
                for (const idJogo of dados.jogosFavoritos) {
                    if (!idsValidos.has(idJogo)) continue;
                    await executarNaConexao(
                        `INSERT INTO avaliacao_jogo (id_streamer, id_jogo, curtido)
                         VALUES (?, ?, 1)
                         ON DUPLICATE KEY UPDATE curtido = 1;`,
                        [idStreamer, idJogo]
                    );
                }
            }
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

async function buscarPerfil(idUsuario) {
    const usuarios = await database.executar(
        `SELECT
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
            c.tipo_jogo,
            COALESCE(cfg.base_atualizada, 1) AS base_atualizada,
            COALESCE(cfg.promo, 1) AS promo,
            COALESCE(cfg.lancamento, 1) AS lancamento,
            COALESCE(cfg.trends, 1) AS trends
         FROM usuario u
         LEFT JOIN streamer s ON s.id_usuario = u.id_usuario
         LEFT JOIN corporacao c ON c.id_usuario = u.id_usuario
         LEFT JOIN configuracao cfg ON cfg.id_usuario = u.id_usuario
         WHERE u.id_usuario = ?
         LIMIT 1;`,
        [idUsuario]
    );

    if (!usuarios || usuarios.length === 0) {
        return null;
    }

    const perfil = usuarios[0];
    let jogosFavoritos = [];

    if (perfil.tipo_usuario === "STREAMER" && perfil.id_streamer) {
        const histRows = await database.executar("SELECT MAX(id_historico) AS idHistoricoAtual FROM historico_base;");
        const idHistoricoAtual = histRows && histRows[0] ? histRows[0].idHistoricoAtual : null;

        if (idHistoricoAtual !== null && idHistoricoAtual !== undefined) {
            jogosFavoritos = await database.executar(
                `SELECT
                    a.id_jogo AS idJogo,
                    m.nome AS nome,
                    d.generos AS generos,
                    mid.imagem_cabecalho AS imagem,
                    a.curtido AS curtido,
                    a.lista_desejos AS listaDesejos
                 FROM avaliacao_jogo a
                 JOIN jogo_main m
                   ON m.id_jogo = a.id_jogo AND m.id_historico = ?
                 LEFT JOIN jogo_detalhes d
                   ON d.id_jogo = m.id_jogo AND d.id_historico = m.id_historico
                 LEFT JOIN jogo_midia mid
                   ON mid.id_jogo = m.id_jogo AND mid.id_historico = m.id_historico
                 WHERE a.id_streamer = ?
                   AND (a.curtido = 1 OR a.lista_desejos = 1)
                 ORDER BY a.curtido DESC, a.data_atualizacao DESC
                 LIMIT 6;`,
                [idHistoricoAtual, perfil.id_streamer]
            );
        }
    }

    return {
        ...perfil,
        jogosFavoritos: jogosFavoritos || []
    };
}

function buscarPorEmailOutroUsuario(email, idUsuario) {
    return database.executar(
        `SELECT id_usuario FROM usuario WHERE LOWER(email) = LOWER(?) AND id_usuario <> ? LIMIT 1;`,
        [email, idUsuario]
    );
}

function atualizarPerfil(idUsuario, dados) {
    return database.executarTransacao(async function (executarNaConexao) {
        const camposUsuario = [];
        const paramsUsuario = [];

        if (dados.nome !== undefined) {
            camposUsuario.push("nome = ?");
            paramsUsuario.push(dados.nome);
        }
        if (dados.email !== undefined) {
            camposUsuario.push("email = ?");
            paramsUsuario.push(dados.email);
        }

        if (camposUsuario.length > 0) {
            paramsUsuario.push(idUsuario);
            await executarNaConexao(
                `UPDATE usuario SET ${camposUsuario.join(", ")} WHERE id_usuario = ?;`,
                paramsUsuario
            );
        }

        if (dados.nomeTwitch !== undefined || dados.urlCanal !== undefined || dados.nickname !== undefined) {
            const camposStreamer = [];
            const paramsStreamer = [];
            if (dados.nickname !== undefined) {
                camposStreamer.push("nickname = ?");
                paramsStreamer.push(dados.nickname);
            }
            if (dados.nomeTwitch !== undefined) {
                camposStreamer.push("nome_twitch = ?");
                paramsStreamer.push(dados.nomeTwitch);
            }
            if (dados.urlCanal !== undefined) {
                camposStreamer.push("url_canal = ?");
                paramsStreamer.push(dados.urlCanal);
            }
            paramsStreamer.push(idUsuario);
            await executarNaConexao(
                `UPDATE streamer SET ${camposStreamer.join(", ")} WHERE id_usuario = ?;`,
                paramsStreamer
            );
        }

        if (dados.nomeEstudio !== undefined || dados.urlEstudio !== undefined || dados.tipoJogo !== undefined) {
            const camposCorp = [];
            const paramsCorp = [];
            if (dados.nomeEstudio !== undefined) {
                camposCorp.push("nome_studio = ?");
                paramsCorp.push(dados.nomeEstudio);
            }
            if (dados.urlEstudio !== undefined) {
                camposCorp.push("url_studio = ?");
                paramsCorp.push(dados.urlEstudio);
            }
            if (dados.tipoJogo !== undefined) {
                camposCorp.push("tipo_jogo = ?");
                paramsCorp.push(dados.tipoJogo);
            }
            paramsCorp.push(idUsuario);
            await executarNaConexao(
                `UPDATE corporacao SET ${camposCorp.join(", ")} WHERE id_usuario = ?;`,
                paramsCorp
            );
        }
    });
}

function verificarEAtualizarSenha(idUsuario, senhaAtual, novaSenha) {
    return database.executarTransacao(async function (executarNaConexao) {
        const linhas = await executarNaConexao(
            `SELECT id_usuario FROM usuario WHERE id_usuario = ? AND senha = ? LIMIT 1;`,
            [idUsuario, senhaAtual]
        );
        if (!linhas || linhas.length === 0) {
            return { valida: false };
        }
        await executarNaConexao(
            `UPDATE usuario SET senha = ? WHERE id_usuario = ?;`,
            [novaSenha, idUsuario]
        );
        return { valida: true };
    });
}

function atualizarConfiguracao(idUsuario, config) {
    const baseAtualizada = config.base_atualizada ? 1 : 0;
    const promo = config.promo ? 1 : 0;
    const lancamento = config.lancamento ? 1 : 0;
    const trends = config.trends ? 1 : 0;

    return database.executar(
        `INSERT INTO configuracao (id_usuario, base_atualizada, promo, lancamento, trends)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
            base_atualizada = VALUES(base_atualizada),
            promo = VALUES(promo),
            lancamento = VALUES(lancamento),
            trends = VALUES(trends);`,
        [idUsuario, baseAtualizada, promo, lancamento, trends]
    );
}

module.exports = {
    buscarPorEmail,
    buscarPorEmailOutroUsuario,
    cadastrar,
    autenticar,
    buscarPerfil,
    atualizarPerfil,
    verificarEAtualizarSenha,
    atualizarConfiguracao
};
