var usuarioModel = require("../models/usuarioModel");
var logModel = require("../models/logModel");

const MAPA_TIPO_USUARIO = {
    STREAMER: "STREAMER",
    LEAD: "LEAD",
    "4": "STREAMER",
    "1": "STREAMER",
    "3": "LEAD",
    "2": "LEAD"
};

function normalizarTipoUsuario(valor) {
    if (valor === undefined || valor === null) return null;
    const chave = String(valor).trim().toUpperCase();
    return MAPA_TIPO_USUARIO[chave] || null;
}

function textoLimpo(valor) {
    return typeof valor === "string" ? valor.trim() : "";
}

function emailValido(email) {
    if (!email || /\s/.test(email)) return false;
    const arroba = email.indexOf("@");
    return arroba > 0 && email.indexOf(".", arroba) > arroba + 1;
}

function urlSemEspacoValida(url) {
    return Boolean(url) && !/\s/.test(url) && url.includes(".");
}

function validarDadosCadastro(body) {
    const nome = textoLimpo(body.nomeServer ?? body.nome);
    const email = textoLimpo(body.emailServer ?? body.email);
    const tipoUsuario = normalizarTipoUsuario(body.tipoServer ?? body.tipoUsuario);
    const senha = typeof (body.senhaServer ?? body.senha) === "string" ? (body.senhaServer ?? body.senha) : "";

    if (!nome || !email || !senha.trim()) {
        return { erro: "Nome, e-mail e senha são obrigatórios." };
    }
    if (nome.length > 50) {
        return { erro: "O nome deve ter no máximo 50 caracteres." };
    }
    if (!emailValido(email) || email.length > 100) {
        return { erro: "Informe um e-mail válido com no máximo 100 caracteres." };
    }
    if (senha.length > 45) {
        return { erro: "A senha deve ter no máximo 45 caracteres." };
    }
    if (!tipoUsuario) {
        return { erro: "Tipo de perfil inválido. Utilize STREAMER ou LEAD." };
    }

    const dados = { nome, email, tipoUsuario, senha };

    if (tipoUsuario === "STREAMER") {
        const nomeTwitch = textoLimpo(body.nomeTwitchServer ?? body.nomeTwitch);
        const urlCanal = textoLimpo(body.urlCanalServer ?? body.urlCanal);
        const nickname = textoLimpo(body.nicknameServer ?? body.nickname) || nomeTwitch;
        const jogosFavoritosRaw = body.jogosFavoritosServer ?? body.jogosFavoritos;

        if (!nomeTwitch || !urlCanal) {
            return { erro: "Nome da Twitch e URL do canal são obrigatórios para Streamer." };
        }
        if (nickname.length > 50 || nomeTwitch.length > 50) {
            return { erro: "Nickname e nome da Twitch devem ter no máximo 50 caracteres." };
        }
        if (!urlSemEspacoValida(urlCanal) || urlCanal.length > 255) {
            return { erro: "Informe uma URL do canal válida (máx. 255 caracteres)." };
        }

        let jogosFavoritos = [];
        if (jogosFavoritosRaw !== undefined && jogosFavoritosRaw !== null) {
            if (!Array.isArray(jogosFavoritosRaw)) {
                return { erro: "Lista de jogos favoritos inválida." };
            }
            const vistos = new Set();
            for (const item of jogosFavoritosRaw) {
                const rawId = item && typeof item === "object" ? item.idJogo : item;
                const idParsed = Number.parseInt(rawId, 10);
                if (Number.isInteger(idParsed) && idParsed > 0 && !vistos.has(idParsed)) {
                    vistos.add(idParsed);
                    jogosFavoritos.push(idParsed);
                }
            }
            if (jogosFavoritos.length > 5) {
                return { erro: "Selecione no máximo 5 jogos favoritos." };
            }
        }

        dados.nickname = nickname;
        dados.nomeTwitch = nomeTwitch;
        dados.urlCanal = urlCanal;
        dados.jogosFavoritos = jogosFavoritos;
    } else {
        const nomeEstudio = textoLimpo(body.nomeEstudioServer ?? body.nomeEstudio);
        const urlEstudio = textoLimpo(body.urlEstudioServer ?? body.urlEstudio);
        const tipoJogo = textoLimpo(body.tipoJogoServer ?? body.tipoJogo);

        if (!nomeEstudio || !urlEstudio || !tipoJogo) {
            return { erro: "Nome do estúdio, URL do estúdio e tipo de jogo são obrigatórios para Lead Game." };
        }
        if (nomeEstudio.length > 45 || tipoJogo.length > 45) {
            return { erro: "Nome do estúdio e tipo de jogo devem ter no máximo 45 caracteres." };
        }
        if (!urlSemEspacoValida(urlEstudio) || urlEstudio.length > 245) {
            return { erro: "Informe uma URL do estúdio válida (máx. 245 caracteres)." };
        }

        dados.nomeEstudio = nomeEstudio;
        dados.urlEstudio = urlEstudio;
        dados.tipoJogo = tipoJogo;
    }

    return { dados };
}

function cadastrarUsuario(req, res) {
    const validacao = validarDadosCadastro(req.body || {});
    if (validacao.erro) {
        return res.status(400).json({ mensagem: validacao.erro });
    }

    const dados = validacao.dados;

    usuarioModel.buscarPorEmail(dados.email)
        .then(function (usuariosExistentes) {
            if (usuariosExistentes.length > 0) {
                return res.status(409).json({ mensagem: "Já existe uma conta cadastrada com este e-mail." });
            }

            return usuarioModel.cadastrar(dados)
                .then(function (resultado) {
                    res.status(201).json(resultado);
                });
        })
        .catch(function (erro) {
            console.log(erro);
            console.log(`Erro no cadastro: ${erro.sqlMessage || erro.message || erro}`);
            res.status(500).json({ mensagem: erro.sqlMessage || "Erro ao cadastrar usuário." });
        });
}

function autenticar(req, res) {
    let email = textoLimpo(req.body?.emailServer ?? req.body?.email);
    let senha = typeof (req.body?.senhaServer ?? req.body?.senha) === "string"
        ? (req.body.senhaServer ?? req.body.senha)
        : "";

    if (!email || !senha) {
        return res.status(400).json({ mensagem: "E-mail e senha são obrigatórios." });
    }

    usuarioModel.autenticar(email, senha)
        .then(function (resultado) {
            console.log(`Resultados Encontrados: ${resultado.length}`);

            if (resultado.length == 1) {
                const usuario = resultado[0];
                return logModel.iniciarSessao(usuario.id_usuario)
                    .then(function (idSessao) {
                        res.json({
                            id: usuario.id_usuario,
                            idSessao: idSessao ?? null,
                            tipoUsuario: usuario.tipo_usuario,
                            perfil: usuario.tipo_usuario,
                            nome: usuario.nome,
                            email: usuario.email,
                            idStreamer: usuario.id_streamer ?? null,
                            nickname: usuario.nickname ?? null,
                            nomeTwitch: usuario.nome_twitch ?? null,
                            urlCanal: usuario.url_canal ?? null,
                            idCorporacao: usuario.id_corporacao ?? null,
                            nomeEstudio: usuario.nome_studio ?? null,
                            urlEstudio: usuario.url_studio ?? null,
                            tipoJogo: usuario.tipo_jogo ?? null
                        });
                    });
            } else if (resultado.length == 0) {
                res.status(403).json({ mensagem: "E-mail e/ou senha inválido(s)." });
            } else {
                res.status(403).json({ mensagem: "Mais de um usuário com o mesmo login e senha." });
            }
        })
        .catch(function (erro) {
            console.log(erro);
            console.log("Erro ao realizar Login: ", erro.sqlMessage || erro.message || erro);
            res.status(500).json({ mensagem: erro.sqlMessage || "Erro ao realizar login." });
        });
}

function parseIdUsuarioParam(valor) {
    const parsed = Number.parseInt(valor, 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function formatarPerfilResposta(perfil) {
    return {
        id: perfil.id_usuario,
        tipoUsuario: perfil.tipo_usuario,
        nome: perfil.nome,
        email: perfil.email,
        idStreamer: perfil.id_streamer ?? null,
        nickname: perfil.nickname ?? null,
        nomeTwitch: perfil.nome_twitch ?? null,
        urlCanal: perfil.url_canal ?? null,
        idCorporacao: perfil.id_corporacao ?? null,
        nomeEstudio: perfil.nome_studio ?? null,
        urlEstudio: perfil.url_studio ?? null,
        tipoJogo: perfil.tipo_jogo ?? null,
        configuracao: {
            base_atualizada: Number(perfil.base_atualizada) === 1,
            promo: Number(perfil.promo) === 1,
            lancamento: Number(perfil.lancamento) === 1,
            trends: Number(perfil.trends) === 1
        },
        jogosFavoritos: perfil.jogosFavoritos || []
    };
}

function obterPerfil(req, res) {
    const idUsuario = parseIdUsuarioParam(req.params.idUsuario);
    if (!idUsuario) {
        return res.status(400).json({ mensagem: "idUsuario inválido." });
    }

    usuarioModel.buscarPerfil(idUsuario)
        .then(function (perfil) {
            if (!perfil) {
                return res.status(404).json({ mensagem: "Usuário não encontrado." });
            }
            res.json(formatarPerfilResposta(perfil));
        })
        .catch(function (erro) {
            console.error("Erro ao carregar perfil:", erro);
            res.status(500).json({ mensagem: erro.sqlMessage || "Erro ao carregar perfil." });
        });
}

async function atualizarPerfil(req, res) {
    const idUsuario = parseIdUsuarioParam(req.params.idUsuario);
    if (!idUsuario) {
        return res.status(400).json({ mensagem: "idUsuario inválido." });
    }

    const body = req.body || {};
    const dados = {};

    if (body.nome !== undefined) {
        const nome = textoLimpo(body.nome);
        if (!nome || nome.length > 50) {
            return res.status(400).json({ mensagem: "Informe um nome válido (até 50 caracteres)." });
        }
        dados.nome = nome;
    }

    if (body.email !== undefined) {
        const email = textoLimpo(body.email);
        if (!emailValido(email) || email.length > 100) {
            return res.status(400).json({ mensagem: "Informe um e-mail válido (até 100 caracteres)." });
        }
        const duplicado = await usuarioModel.buscarPorEmailOutroUsuario(email, idUsuario);
        if (duplicado && duplicado.length > 0) {
            return res.status(409).json({ mensagem: "Já existe outra conta usando este e-mail." });
        }
        dados.email = email;
    }

    if (body.nomeTwitch !== undefined) {
        const nomeTwitch = textoLimpo(body.nomeTwitch);
        if (!nomeTwitch || nomeTwitch.length > 50) {
            return res.status(400).json({ mensagem: "Nome do canal inválido (até 50 caracteres)." });
        }
        dados.nomeTwitch = nomeTwitch;
    }

    if (body.urlCanal !== undefined) {
        const urlCanal = textoLimpo(body.urlCanal);
        if (!urlSemEspacoValida(urlCanal) || urlCanal.length > 255) {
            return res.status(400).json({ mensagem: "URL do canal inválida (até 255 caracteres)." });
        }
        dados.urlCanal = urlCanal;
    }

    if (body.nickname !== undefined) {
        const nickname = textoLimpo(body.nickname);
        if (!nickname || nickname.length > 50) {
            return res.status(400).json({ mensagem: "Nickname inválido (até 50 caracteres)." });
        }
        dados.nickname = nickname;
    }

    if (body.nomeEstudio !== undefined) {
        const nomeEstudio = textoLimpo(body.nomeEstudio);
        if (!nomeEstudio || nomeEstudio.length > 45) {
            return res.status(400).json({ mensagem: "Nome do estúdio inválido (até 45 caracteres)." });
        }
        dados.nomeEstudio = nomeEstudio;
    }

    if (body.urlEstudio !== undefined) {
        const urlEstudio = textoLimpo(body.urlEstudio);
        if (!urlSemEspacoValida(urlEstudio) || urlEstudio.length > 245) {
            return res.status(400).json({ mensagem: "URL do estúdio inválida (até 245 caracteres)." });
        }
        dados.urlEstudio = urlEstudio;
    }

    if (body.tipoJogo !== undefined) {
        const tipoJogo = textoLimpo(body.tipoJogo);
        if (!tipoJogo || tipoJogo.length > 45) {
            return res.status(400).json({ mensagem: "Gêneros/tipo de jogo inválidos (até 45 caracteres)." });
        }
        dados.tipoJogo = tipoJogo;
    }

    if (Object.keys(dados).length === 0) {
        return res.status(400).json({ mensagem: "Nenhum campo válido enviado para atualização." });
    }

    try {
        await usuarioModel.atualizarPerfil(idUsuario, dados);
        const perfilAtualizado = await usuarioModel.buscarPerfil(idUsuario);
        if (!perfilAtualizado) {
            return res.status(404).json({ mensagem: "Usuário não encontrado." });
        }
        res.json(formatarPerfilResposta(perfilAtualizado));
    } catch (erro) {
        console.error("Erro ao atualizar perfil:", erro);
        res.status(500).json({ mensagem: erro.sqlMessage || "Erro ao atualizar perfil." });
    }
}

function atualizarSenha(req, res) {
    const idUsuario = parseIdUsuarioParam(req.params.idUsuario);
    if (!idUsuario) {
        return res.status(400).json({ mensagem: "idUsuario inválido." });
    }

    const senhaAtual = typeof req.body?.senhaAtual === "string" ? req.body.senhaAtual : "";
    const novaSenha = typeof req.body?.novaSenha === "string" ? req.body.novaSenha : "";

    if (!senhaAtual || !novaSenha.trim()) {
        return res.status(400).json({ mensagem: "Informe a senha atual e a nova senha." });
    }
    if (novaSenha.length > 45) {
        return res.status(400).json({ mensagem: "A nova senha deve ter no máximo 45 caracteres." });
    }

    usuarioModel.verificarEAtualizarSenha(idUsuario, senhaAtual, novaSenha)
        .then(function (resultado) {
            if (!resultado.valida) {
                return res.status(403).json({ mensagem: "Senha atual incorreta." });
            }
            res.json({ mensagem: "Senha atualizada com sucesso." });
        })
        .catch(function (erro) {
            console.error("Erro ao atualizar senha:", erro);
            res.status(500).json({ mensagem: erro.sqlMessage || "Erro ao atualizar senha." });
        });
}

function atualizarConfiguracao(req, res) {
    const idUsuario = parseIdUsuarioParam(req.params.idUsuario);
    if (!idUsuario) {
        return res.status(400).json({ mensagem: "idUsuario inválido." });
    }

    const body = req.body || {};
    usuarioModel.atualizarConfiguracao(idUsuario, {
        base_atualizada: Boolean(body.base_atualizada),
        promo: Boolean(body.promo),
        lancamento: Boolean(body.lancamento),
        trends: Boolean(body.trends)
    })
        .then(function () {
            res.json({
                base_atualizada: Boolean(body.base_atualizada),
                promo: Boolean(body.promo),
                lancamento: Boolean(body.lancamento),
                trends: Boolean(body.trends)
            });
        })
        .catch(function (erro) {
            console.error("Erro ao salvar configurações:", erro);
            res.status(500).json({ mensagem: erro.sqlMessage || "Erro ao salvar configurações." });
        });
}

module.exports = {
    cadastrarUsuario,
    autenticar,
    obterPerfil,
    atualizarPerfil,
    atualizarSenha,
    atualizarConfiguracao
};
