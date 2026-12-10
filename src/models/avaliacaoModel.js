var database = require("../database/config");

function buscarPorStreamerEJogo(idStreamer, idJogo) {
    console.log(`Buscando avaliação do streamer ${idStreamer} para o jogo ${idJogo}`);

    let instrucaoSQL = `
        SELECT id_avaliacao, id_streamer, id_jogo, curtido,
               ja_transmitido, data_criacao, data_atualizacao
        FROM avaliacao_jogo
        WHERE id_streamer = ? AND id_jogo = ?;
    `;
    return database.executar(instrucaoSQL, [idStreamer, idJogo]);
}

function listarPorStreamer(idStreamer) {
    console.log(`Listando todas as avaliações do streamer ${idStreamer}`);

    let instrucaoSQL = `
        SELECT id_avaliacao, id_streamer, id_jogo, curtido,
               ja_transmitido, data_criacao, data_atualizacao
        FROM avaliacao_jogo
        WHERE id_streamer = ?
        ORDER BY data_atualizacao DESC;
    `;
    return database.executar(instrucaoSQL, [idStreamer]);
}

function salvar(idStreamer, idJogo, curtido, jaTransmitido) {
    console.log(`Salvando avaliação (upsert) do streamer ${idStreamer} para o jogo ${idJogo}`);

    let instrucaoSQL = `
        INSERT INTO avaliacao_jogo
            (id_streamer, id_jogo, curtido, ja_transmitido)
        VALUES
            (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            curtido = VALUES(curtido),
            ja_transmitido = VALUES(ja_transmitido);
    `;
    return database.executar(instrucaoSQL, [
        idStreamer,
        idJogo,
        curtido ? 1 : 0,
        jaTransmitido ? 1 : 0
    ]);
}

function toggleCampo(idStreamer, idJogo, campo) {
    console.log(`Alternando "${campo}" do streamer ${idStreamer} para o jogo ${idJogo}`);

    let instrucaoSQL = `
        INSERT INTO avaliacao_jogo (id_streamer, id_jogo, ${campo})
        VALUES (?, ?, 1)
        ON DUPLICATE KEY UPDATE ${campo} = 1 - ${campo};
    `;
    return database.executar(instrucaoSQL, [idStreamer, idJogo]);
}

function deletar(idStreamer, idJogo) {
    console.log(`Removendo avaliação do streamer ${idStreamer} para o jogo ${idJogo}`);

    let instrucaoSQL = `
        DELETE FROM avaliacao_jogo
        WHERE id_streamer = ? AND id_jogo = ?;
    `;
    return database.executar(instrucaoSQL, [idStreamer, idJogo]);
}

module.exports = {
    buscarPorStreamerEJogo,
    listarPorStreamer,
    salvar,
    toggleCampo,
    deletar
};
