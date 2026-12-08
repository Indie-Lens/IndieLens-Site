const database = require("../database/config");

const camposSelect = `
    id_live AS idLive,
    id_streamer AS idStreamer,
    nome_jogo AS nomeJogo,
    categoria,
    titulo_live AS tituloLive,
    descricao,
    DATE_FORMAT(data_live, '%Y-%m-%d') AS dataLive,
    TIME_FORMAT(hora_inicio, '%H:%i:%s') AS horaInicio,
    TIME_FORMAT(hora_termino, '%H:%i:%s') AS horaTermino,
    duracao,
    media_espectadores AS mediaEspectadores,
    pico_espectadores AS picoEspectadores,
    visualizacoes_totais AS visualizacoesTotais,
    novos_seguidores AS novosSeguidores,
    nota_avaliacao AS notaAvaliacao,
    engajamento_chat AS engajamentoChat,
    ponto_alto AS pontoAlto,
    ponto_melhoria AS pontoMelhoria,
    data_registro AS dataRegistro
`;

async function anexarImagensJogos(lives) {
    if (!Array.isArray(lives) || lives.length === 0) {
        return lives || [];
    }

    const nomes = Array.from(new Set(
        lives
            .map((l) => String(l.nomeJogo || "").trim().toLowerCase())
            .filter(Boolean)
    ));

    if (nomes.length === 0) {
        return lives;
    }

    try {
        const histRows = await database.executar("SELECT MAX(id_historico) AS idHistoricoAtual FROM historico_base;");
        const idHistoricoAtual = histRows && histRows[0] ? histRows[0].idHistoricoAtual : null;
        if (idHistoricoAtual === null || idHistoricoAtual === undefined) {
            return lives;
        }

        const placeholders = nomes.map(() => "?").join(", ");
        const midias = await database.executar(
            `SELECT LOWER(TRIM(m.nome)) AS chaveNome, mid.imagem_cabecalho AS imagem
             FROM jogo_main m
             JOIN jogo_midia mid
               ON mid.id_jogo = m.id_jogo AND mid.id_historico = m.id_historico
             WHERE m.id_historico = ?
               AND LOWER(TRIM(m.nome)) IN (${placeholders})
               AND mid.imagem_cabecalho IS NOT NULL;`,
            [idHistoricoAtual, ...nomes]
        );

        const mapa = {};
        for (const item of midias || []) {
            if (item.chaveNome && item.imagem && !mapa[item.chaveNome]) {
                mapa[item.chaveNome] = item.imagem;
            }
        }

        return lives.map((l) => ({
            ...l,
            imagemJogo: mapa[String(l.nomeJogo || "").trim().toLowerCase()] || null
        }));
    } catch (erro) {
        console.error("Aviso ao buscar imagens das lives:", erro.message || erro);
        return lives;
    }
}

async function listarPorStreamer(idStreamer) {
    const instrucaoSQL = `
        SELECT ${camposSelect}
        FROM live
        WHERE id_streamer = ?
        ORDER BY data_live DESC, hora_inicio DESC, id_live DESC;
    `;

    const lives = await database.executar(instrucaoSQL, [idStreamer]);
    return anexarImagensJogos(lives);
}

async function buscarPorId(idLive, idStreamer) {
    const instrucaoSQL = `
        SELECT ${camposSelect}
        FROM live
        WHERE id_live = ? AND id_streamer = ?
        LIMIT 1;
    `;

    const lives = await database.executar(instrucaoSQL, [idLive, idStreamer]);
    return anexarImagensJogos(lives);
}

function cadastrar(dados) {
    const instrucaoSQL = `
        INSERT INTO live (
            id_streamer,
            nome_jogo,
            categoria,
            titulo_live,
            descricao,
            data_live,
            hora_inicio,
            hora_termino,
            duracao,
            media_espectadores,
            pico_espectadores,
            visualizacoes_totais,
            novos_seguidores,
            nota_avaliacao,
            engajamento_chat,
            ponto_alto,
            ponto_melhoria,
            data_registro
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP);
    `;

    const valores = [
        dados.idStreamer,
        dados.nomeJogo,
        dados.categoria,
        dados.tituloLive,
        dados.descricao,
        dados.dataLive,
        dados.horaInicio,
        dados.horaTermino,
        dados.duracao,
        dados.mediaEspectadores,
        dados.picoEspectadores,
        dados.visualizacoesTotais,
        dados.novosSeguidores,
        dados.notaAvaliacao,
        dados.engajamentoChat,
        dados.pontoAlto,
        dados.pontoMelhoria
    ];

    return database.executar(instrucaoSQL, valores);
}

function atualizar(idLive, idStreamer, dados) {
    const instrucaoSQL = `
        UPDATE live SET
            nome_jogo = ?,
            categoria = ?,
            titulo_live = ?,
            descricao = ?,
            data_live = ?,
            hora_inicio = ?,
            hora_termino = ?,
            duracao = ?,
            media_espectadores = ?,
            pico_espectadores = ?,
            visualizacoes_totais = ?,
            novos_seguidores = ?,
            nota_avaliacao = ?,
            engajamento_chat = ?,
            ponto_alto = ?,
            ponto_melhoria = ?
        WHERE id_live = ? AND id_streamer = ?;
    `;

    const valores = [
        dados.nomeJogo,
        dados.categoria,
        dados.tituloLive,
        dados.descricao,
        dados.dataLive,
        dados.horaInicio,
        dados.horaTermino,
        dados.duracao,
        dados.mediaEspectadores,
        dados.picoEspectadores,
        dados.visualizacoesTotais,
        dados.novosSeguidores,
        dados.notaAvaliacao,
        dados.engajamentoChat,
        dados.pontoAlto,
        dados.pontoMelhoria,
        idLive,
        idStreamer
    ];

    return database.executar(instrucaoSQL, valores);
}

function excluir(idLive, idStreamer) {
    const instrucaoSQL = `
        DELETE FROM live
        WHERE id_live = ? AND id_streamer = ?;
    `;

    return database.executar(instrucaoSQL, [idLive, idStreamer]);
}

async function resolverIdStreamer(idStreamer, idUsuario) {
    const idStr = Number(idStreamer);
    if (Number.isInteger(idStr) && idStr > 0) {
        const rows = await database.executar(
            "SELECT id_streamer AS idStreamer FROM streamer WHERE id_streamer = ? LIMIT 1;",
            [idStr]
        );
        if (rows && rows[0] && rows[0].idStreamer) {
            return Number(rows[0].idStreamer);
        }
    }

    const idUsr = Number(idUsuario);
    const idUsuarioBusca = Number.isInteger(idUsr) && idUsr > 0
        ? idUsr
        : (Number.isInteger(idStr) && idStr > 0 ? idStr : null);

    if (!idUsuarioBusca) {
        return null;
    }

    const rowsUsuario = await database.executar(
        "SELECT id_streamer AS idStreamer FROM streamer WHERE id_usuario = ? LIMIT 1;",
        [idUsuarioBusca]
    );
    if (rowsUsuario && rowsUsuario[0] && rowsUsuario[0].idStreamer) {
        return Number(rowsUsuario[0].idStreamer);
    }

    const usuarios = await database.executar(
        "SELECT id_usuario AS idUsuario, tipo_usuario AS tipoUsuario, nome FROM usuario WHERE id_usuario = ? LIMIT 1;",
        [idUsuarioBusca]
    );
    if (usuarios && usuarios[0] && String(usuarios[0].tipoUsuario || "").toUpperCase() === "STREAMER") {
        const resInsercao = await database.executar(
            "INSERT INTO streamer (id_usuario, nickname) VALUES (?, ?);",
            [idUsuarioBusca, usuarios[0].nome || null]
        );
        if (resInsercao && resInsercao.insertId) {
            return Number(resInsercao.insertId);
        }
    }

    return null;
}

module.exports = {
    resolverIdStreamer,
    listarPorStreamer,
    buscarPorId,
    cadastrar,
    atualizar,
    excluir
};
