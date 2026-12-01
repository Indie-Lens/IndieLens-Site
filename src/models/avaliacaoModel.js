var database = require("../database/config");

function buscarPorStreamerEJogo(idStreamer, idJogo) {
    console.log(`Buscando avaliação do streamer ${idStreamer} para o jogo ${idJogo}`);

    let instrucaoSQL = `
        SELECT id_avaliacao, id_streamer, id_jogo, curtido, lista_desejos,
               ja_transmitido, nota_pessoal, data_criacao, data_atualizacao
        FROM avaliacao_jogo
        WHERE id_streamer = ? AND id_jogo = ?;
    `;
    return database.executar(instrucaoSQL, [idStreamer, idJogo]);
}

function listarPorStreamer(idStreamer) {
    console.log(`Listando todas as avaliações do streamer ${idStreamer}`);

    let instrucaoSQL = `
        SELECT id_avaliacao, id_streamer, id_jogo, curtido, lista_desejos,
               ja_transmitido, nota_pessoal, data_criacao, data_atualizacao
        FROM avaliacao_jogo
        WHERE id_streamer = ?
        ORDER BY data_atualizacao DESC;
    `;
    return database.executar(instrucaoSQL, [idStreamer]);
}

function salvar(idStreamer, idJogo, curtido, listaDesejos, jaTransmitido, notaPessoal) {
    console.log(`Salvando avaliação (upsert) do streamer ${idStreamer} para o jogo ${idJogo}`);

    let nota = notaPessoal ? String(notaPessoal) : null;

    let instrucaoSQL = `
        INSERT INTO avaliacao_jogo
            (id_streamer, id_jogo, curtido, lista_desejos, ja_transmitido, nota_pessoal)
        VALUES
            (?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            curtido = VALUES(curtido),
            lista_desejos = VALUES(lista_desejos),
            ja_transmitido = VALUES(ja_transmitido),
            nota_pessoal = VALUES(nota_pessoal);
    `;
    return database.executar(instrucaoSQL, [
        idStreamer,
        idJogo,
        curtido ? 1 : 0,
        listaDesejos ? 1 : 0,
        jaTransmitido ? 1 : 0,
        nota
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

function atualizarNota(idStreamer, idJogo, notaPessoal) {
    console.log(`Atualizando nota pessoal do streamer ${idStreamer} para o jogo ${idJogo}`);

    let nota = notaPessoal ? String(notaPessoal) : null;

    let instrucaoSQL = `
        INSERT INTO avaliacao_jogo (id_streamer, id_jogo, nota_pessoal)
        VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE nota_pessoal = VALUES(nota_pessoal);
    `;
    return database.executar(instrucaoSQL, [idStreamer, idJogo, nota]);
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
    atualizarNota,
    deletar
};
