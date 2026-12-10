const liveModel = require("../models/liveModel");

function numeroInteiroNaoNegativo(valor) {
    return valor !== undefined && valor !== null && valor !== "" &&
        Number.isInteger(Number(valor)) && Number(valor) >= 0;
}

function idValido(valor) {
    return valor !== undefined && valor !== null && valor !== "" &&
        Number.isInteger(Number(valor)) && Number(valor) > 0;
}

function validarData(data) {
    if (typeof data !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
    const [ano, mes, dia] = data.split("-").map(Number);
    const dataVerificada = new Date(ano, mes - 1, dia);
    return dataVerificada.getFullYear() === ano &&
        dataVerificada.getMonth() === mes - 1 &&
        dataVerificada.getDate() === dia;
}

function validarHora(hora) {
    return typeof hora === "string" && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(hora);
}

function calcularDuracao(horaInicio, horaTermino) {
    const [horaInicial, minutoInicial] = horaInicio.split(":").map(Number);
    const [horaFinal, minutoFinal] = horaTermino.split(":").map(Number);

    let minutos = (horaFinal * 60 + minutoFinal) - (horaInicial * 60 + minutoInicial);
    if (minutos <= 0) minutos += 24 * 60;

    const horas = Math.floor(minutos / 60);
    const minutosRestantes = minutos % 60;
    return `${horas}h ${minutosRestantes}min`;
}

function obterCampo(body, camelCase, snakeCase) {
    return body[camelCase] !== undefined ? body[camelCase] : body[snakeCase];
}

function normalizarDados(body) {
    const dados = {
        idStreamer: obterCampo(body, "idStreamer", "id_streamer"),
        idUsuario: obterCampo(body, "idUsuario", "id_usuario"),
        nomeJogo: obterCampo(body, "nomeJogo", "nome_jogo"),
        categoria: body.categoria,
        tituloLive: obterCampo(body, "tituloLive", "titulo_live"),
        descricao: body.descricao,
        dataLive: obterCampo(body, "dataLive", "data_live"),
        horaInicio: obterCampo(body, "horaInicio", "hora_inicio"),
        horaTermino: obterCampo(body, "horaTermino", "hora_termino"),
        mediaEspectadores: obterCampo(body, "mediaEspectadores", "media_espectadores"),
        picoEspectadores: obterCampo(body, "picoEspectadores", "pico_espectadores"),
        visualizacoesTotais: obterCampo(body, "visualizacoesTotais", "visualizacoes_totais"),
        novosSeguidores: obterCampo(body, "novosSeguidores", "novos_seguidores"),
        notaAvaliacao: obterCampo(body, "notaAvaliacao", "nota_avaliacao"),
        engajamentoChat: obterCampo(body, "engajamentoChat", "engajamento_chat"),
        pontoAlto: obterCampo(body, "pontoAlto", "ponto_alto"),
        pontoMelhoria: obterCampo(body, "pontoMelhoria", "ponto_melhoria")
    };

    const obrigatorios = [
        ["nomeJogo", dados.nomeJogo],
        ["tituloLive", dados.tituloLive],
        ["dataLive", dados.dataLive],
        ["horaInicio", dados.horaInicio],
        ["horaTermino", dados.horaTermino]
    ];

    const faltando = obrigatorios
        .filter(([, valor]) => typeof valor !== "string" || !valor.trim())
        .map(([campo]) => campo);

    if (faltando.length) {
        return { erro: `Preencha os campos obrigatórios: ${faltando.join(", ")}.` };
    }

    if (!idValido(dados.idStreamer) && !idValido(dados.idUsuario)) {
        return { erro: "Informe um idStreamer ou idUsuario válido." };
    }
    if (!validarData(dados.dataLive)) return { erro: "A data deve estar no formato AAAA-MM-DD e ser válida." };
    if (!validarHora(dados.horaInicio) || !validarHora(dados.horaTermino)) {
        return { erro: "Os horários devem estar no formato HH:MM ou HH:MM:SS." };
    }
    const inicioEmMinutos = dados.horaInicio.split(":").slice(0, 2).map(Number);
    const terminoEmMinutos = dados.horaTermino.split(":").slice(0, 2).map(Number);
    if (inicioEmMinutos[0] === terminoEmMinutos[0] && inicioEmMinutos[1] === terminoEmMinutos[1]) {
        return { erro: "O horário de início e término não pode ser igual." };
    }

    const metricas = [
        ["mediaEspectadores", dados.mediaEspectadores],
        ["picoEspectadores", dados.picoEspectadores],
        ["visualizacoesTotais", dados.visualizacoesTotais],
        ["novosSeguidores", dados.novosSeguidores]
    ];

    for (const [campo, valor] of metricas) {
        if (!numeroInteiroNaoNegativo(valor)) {
            return { erro: `${campo} deve ser um número inteiro não negativo.` };
        }
        dados[campo] = Number(valor);
    }

    if (dados.picoEspectadores < dados.mediaEspectadores) {
        return { erro: "O pico de espectadores deve ser maior ou igual à média." };
    }

    if (!Number.isInteger(Number(dados.notaAvaliacao)) ||
        Number(dados.notaAvaliacao) < 1 || Number(dados.notaAvaliacao) > 5) {
        return { erro: "A nota de avaliação deve ser um número inteiro entre 1 e 5." };
    }

    dados.notaAvaliacao = Number(dados.notaAvaliacao);
    dados.nomeJogo = dados.nomeJogo.trim();
    dados.categoria = dados.categoria && String(dados.categoria).trim() ? String(dados.categoria).trim() : "Indie";
    dados.tituloLive = dados.tituloLive.trim();
    dados.descricao = dados.descricao ? String(dados.descricao).trim() : null;
    dados.engajamentoChat = dados.engajamentoChat ? String(dados.engajamentoChat).trim() : null;
    dados.pontoAlto = dados.pontoAlto ? String(dados.pontoAlto).trim() : null;
    dados.pontoMelhoria = dados.pontoMelhoria ? String(dados.pontoMelhoria).trim() : null;

    const excedidos = [];
    if (dados.nomeJogo.length > 100) excedidos.push("nomeJogo (máx. 100)");
    if (dados.categoria && dados.categoria.length > 100) excedidos.push("categoria (máx. 100)");
    if (dados.tituloLive.length > 100) excedidos.push("tituloLive (máx. 100)");
    if (dados.descricao && dados.descricao.length > 500) excedidos.push("descricao (máx. 500)");
    if (dados.engajamentoChat && dados.engajamentoChat.length > 250) excedidos.push("engajamentoChat (máx. 250)");
    if (dados.pontoAlto && dados.pontoAlto.length > 250) excedidos.push("pontoAlto (máx. 250)");
    if (dados.pontoMelhoria && dados.pontoMelhoria.length > 250) excedidos.push("pontoMelhoria (máx. 250)");

    if (excedidos.length) {
        return { erro: `Limite de caracteres excedido em: ${excedidos.join(", ")}.` };
    }

    dados.duracao = calcularDuracao(dados.horaInicio, dados.horaTermino);
    if (dados.duracao.length > 20) return { erro: "A duração calculada ultrapassou 20 caracteres." };

    dados.idStreamer = idValido(dados.idStreamer) ? Number(dados.idStreamer) : null;
    dados.idUsuario = idValido(dados.idUsuario) ? Number(dados.idUsuario) : null;
    return { dados };
}

function mapearErroSql(erro, mensagemPadrao) {
    const codigo = erro && erro.code;
    if (codigo === "ER_NO_REFERENCED_ROW_2" || codigo === "ER_NO_REFERENCED_ROW") {
        return { status: 400, mensagem: "Streamer não encontrado no banco de dados para vincular à live." };
    }
    if (codigo === "ER_DATA_TOO_LONG") {
        return { status: 400, mensagem: "Um dos campos ultrapassou o tamanho máximo permitido no banco de dados." };
    }
    if (codigo === "ER_NO_SUCH_TABLE" || codigo === "ER_BAD_FIELD_ERROR") {
        return { status: 500, mensagem: "Estrutura da tabela live incompatível no banco de dados." };
    }
    return { status: 500, mensagem: (erro && erro.sqlMessage) || mensagemPadrao };
}

async function listar(req, res) {
    const idStreamer = req.query.streamerId || req.query.idStreamer;
    const idUsuario = req.query.idUsuario || req.query.id_usuario;
    if (!idValido(idStreamer) && !idValido(idUsuario)) {
        return res.status(400).json({ mensagem: "Informe um streamerId ou idUsuario válido na query string." });
    }

    try {
        const idStreamerResolvido = await liveModel.resolverIdStreamer(idStreamer, idUsuario);
        if (!idStreamerResolvido) {
            return res.status(400).json({ mensagem: "Streamer não encontrado para o usuário informado." });
        }
        const lives = await liveModel.listarPorStreamer(idStreamerResolvido);
        return res.status(200).json(lives);
    } catch (erro) {
        console.error("Erro ao listar lives:", erro);
        const falha = mapearErroSql(erro, "Não foi possível listar as lives.");
        return res.status(falha.status).json({ mensagem: falha.mensagem });
    }
}

async function buscarPorId(req, res) {
    const idLive = req.params.id;
    const idStreamer = req.query.streamerId || req.query.idStreamer;
    const idUsuario = req.query.idUsuario || req.query.id_usuario;

    if (!idValido(idLive) || (!idValido(idStreamer) && !idValido(idUsuario))) {
        return res.status(400).json({ mensagem: "Informe IDs válidos para a live e o streamer." });
    }

    try {
        const idStreamerResolvido = await liveModel.resolverIdStreamer(idStreamer, idUsuario);
        if (!idStreamerResolvido) {
            return res.status(404).json({ mensagem: "Streamer não encontrado." });
        }
        const resultado = await liveModel.buscarPorId(Number(idLive), idStreamerResolvido);
        if (!resultado.length) return res.status(404).json({ mensagem: "Live não encontrada para esse streamer." });
        return res.status(200).json(resultado[0]);
    } catch (erro) {
        console.error("Erro ao buscar live:", erro);
        const falha = mapearErroSql(erro, "Não foi possível buscar a live.");
        return res.status(falha.status).json({ mensagem: falha.mensagem });
    }
}

async function cadastrar(req, res) {
    const validacao = normalizarDados(req.body || {});
    if (validacao.erro) return res.status(400).json({ mensagem: validacao.erro });

    try {
        const idStreamerResolvido = await liveModel.resolverIdStreamer(
            validacao.dados.idStreamer,
            validacao.dados.idUsuario
        );
        if (!idStreamerResolvido) {
            return res.status(400).json({ mensagem: "Streamer não encontrado para vincular à live. Faça login novamente." });
        }
        validacao.dados.idStreamer = idStreamerResolvido;

        const resultado = await liveModel.cadastrar(validacao.dados);
        return res.status(201).json({
            mensagem: "Live cadastrada com sucesso.",
            idLive: resultado.insertId,
            idStreamer: idStreamerResolvido
        });
    } catch (erro) {
        console.error("Erro ao cadastrar live:", erro);
        const falha = mapearErroSql(erro, "Não foi possível cadastrar a live.");
        return res.status(falha.status).json({ mensagem: falha.mensagem });
    }
}

async function atualizar(req, res) {
    const idLive = req.params.id;
    if (!idValido(idLive)) return res.status(400).json({ mensagem: "Informe um id de live válido." });

    const validacao = normalizarDados(req.body || {});
    if (validacao.erro) return res.status(400).json({ mensagem: validacao.erro });

    try {
        const idStreamerResolvido = await liveModel.resolverIdStreamer(
            validacao.dados.idStreamer,
            validacao.dados.idUsuario
        );
        if (!idStreamerResolvido) {
            return res.status(400).json({ mensagem: "Streamer não encontrado." });
        }
        validacao.dados.idStreamer = idStreamerResolvido;

        const resultado = await liveModel.atualizar(Number(idLive), idStreamerResolvido, validacao.dados);
        if (!resultado.affectedRows) {
            const existente = await liveModel.buscarPorId(Number(idLive), idStreamerResolvido);
            if (!existente.length) return res.status(404).json({ mensagem: "Live não encontrada para esse streamer." });
        }
        return res.status(200).json({ mensagem: "Live atualizada com sucesso." });
    } catch (erro) {
        console.error("Erro ao atualizar live:", erro);
        const falha = mapearErroSql(erro, "Não foi possível atualizar a live.");
        return res.status(falha.status).json({ mensagem: falha.mensagem });
    }
}

async function excluir(req, res) {
    const idLive = req.params.id;
    const idStreamer = req.query.streamerId || req.query.idStreamer || req.body?.idStreamer || req.body?.id_streamer;
    const idUsuario = req.query.idUsuario || req.query.id_usuario || req.body?.idUsuario || req.body?.id_usuario;

    if (!idValido(idLive) || (!idValido(idStreamer) && !idValido(idUsuario))) {
        return res.status(400).json({ mensagem: "Informe IDs válidos para a live e o streamer." });
    }

    try {
        const idStreamerResolvido = await liveModel.resolverIdStreamer(idStreamer, idUsuario);
        if (!idStreamerResolvido) {
            return res.status(404).json({ mensagem: "Streamer não encontrado." });
        }
        const resultado = await liveModel.excluir(Number(idLive), idStreamerResolvido);
        if (!resultado.affectedRows) return res.status(404).json({ mensagem: "Live não encontrada para esse streamer." });
        return res.status(200).json({ mensagem: "Live excluída com sucesso." });
    } catch (erro) {
        console.error("Erro ao excluir live:", erro);
        const falha = mapearErroSql(erro, "Não foi possível excluir a live.");
        return res.status(falha.status).json({ mensagem: falha.mensagem });
    }
}

module.exports = { listar, buscarPorId, cadastrar, atualizar, excluir };
