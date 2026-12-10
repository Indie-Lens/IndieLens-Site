const swaggerJsdoc = require("swagger-jsdoc");
const path = require("path");

const opcoes = {
    definition: {
        openapi: "3.0.0",
        info: {
            title: "IndieLens API",
            version: "1.0.0",
            description: "Documentação da API do IndieLens"
        },
        servers: [
            {
                url: "/",
                description: "Servidor atual"
            }
        ],
        components: {
            schemas: {
                LiveInput: {
                    type: "object",
                    required: [
                        "idStreamer", "nomeJogo", "categoria", "tituloLive",
                        "dataLive", "horaInicio", "horaTermino",
                        "mediaEspectadores", "picoEspectadores",
                        "visualizacoesTotais", "novosSeguidores", "notaAvaliacao"
                    ],
                    properties: {
                        idStreamer: { type: "integer", example: 12 },
                        nomeJogo: { type: "string", example: "Hollow Knight" },
                        categoria: { type: "string", example: "Metroidvania" },
                        tituloLive: { type: "string", example: "Rumo ao final" },
                        dataLive: { type: "string", format: "date", example: "2026-11-24" },
                        horaInicio: { type: "string", example: "19:00" },
                        horaTermino: { type: "string", example: "21:30" },
                        mediaEspectadores: { type: "integer", example: 120 },
                        picoEspectadores: { type: "integer", example: 180 },
                        visualizacoesTotais: { type: "integer", example: 950 },
                        novosSeguidores: { type: "integer", example: 14 },
                        notaAvaliacao: { type: "integer", minimum: 1, maximum: 5, example: 4 },
                        descricao: { type: "string" },
                        engajamentoChat: { type: "string" },
                        pontoAlto: { type: "string" },
                        pontoMelhoria: { type: "string" }
                    }
                },
                CadastroUsuario: {
                    type: "object",
                    required: ["nomeServer", "emailServer", "tipoServer", "senhaServer"],
                    properties: {
                        nomeServer: { type: "string", example: "Ana Silva" },
                        emailServer: { type: "string", format: "email", example: "ana@email.com" },
                        tipoServer: { type: "string", enum: ["STREAMER", "LEAD"], example: "STREAMER" },
                        senhaServer: { type: "string", format: "password" },
                        nomeTwitchServer: { type: "string", example: "anaplays" },
                        urlCanalServer: { type: "string", example: "twitch.tv/anaplays" },
                        jogosFavoritosServer: {
                            type: "array",
                            maxItems: 5,
                            items: { type: "integer" },
                            example: [10, 25, 42],
                            description: "IDs de até 5 jogos favoritos selecionados no cadastro de Streamer"
                        },
                        nomeEstudioServer: { type: "string", example: "Studio Indie" },
                        urlEstudioServer: { type: "string", example: "studioindie.com" },
                        tipoJogoServer: { type: "string", example: "RPG" }
                    }
                },
                Credenciais: {
                    type: "object",
                    required: ["emailServer", "senhaServer"],
                    properties: {
                        emailServer: { type: "string", format: "email", example: "ana@email.com" },
                        senhaServer: { type: "string", format: "password" }
                    }
                },
                UsuarioAutenticado: {
                    type: "object",
                    properties: {
                        id: { type: "integer", example: 12 },
                        idSessao: { type: "integer", nullable: true, example: 45 },
                        tipoUsuario: { type: "string", enum: ["STREAMER", "LEAD"], example: "STREAMER" },
                        perfil: { type: "string", enum: ["STREAMER", "LEAD"], example: "STREAMER" },
                        nome: { type: "string", example: "Ana Silva" },
                        email: { type: "string", format: "email", example: "ana@email.com" },
                        idStreamer: { type: "integer", nullable: true, example: 3 },
                        idCorporacao: { type: "integer", nullable: true, example: null }
                    }
                },
                SimulacaoInput: {
                    type: "object",
                    required: ["idUsuario", "nome", "preco", "data", "tag", "genero"],
                    properties: {
                        idUsuario: { type: "integer", example: 12 },
                        nome: { type: "string", example: "Meu jogo indie" },
                        preco: { type: "number", format: "double", example: 29.9 },
                        data: { type: "string", format: "date", example: "2026-12-01" },
                        tag: { type: "string", example: "Roguelike, Ação" },
                        genero: { type: "string", example: "Ação" }
                    }
                },
                Simulacao: {
                    type: "object",
                    properties: {
                        id: { type: "integer", example: 34 },
                        nome: { type: "string", example: "Meu jogo indie" },
                        preco: { type: "number", format: "double", example: 29.9 },
                        data: { type: "string", format: "date", example: "2026-12-01" },
                        tag: { type: "string", example: "Roguelike, Ação" },
                        genero: { type: "string", example: "Ação" }
                    }
                },
                JogoSemelhante: {
                    type: "object",
                    properties: {
                        nome: { type: "string", example: "Jogo parecido" },
                        preco: { type: "number", format: "double", example: 24.9 },
                        data: { type: "string", format: "date", example: "2026-10-15" },
                        descricao: { type: "string", nullable: true },
                        genero: { type: "string" },
                        tag: { type: "string" }
                    }
                },
                Avaliacao: {
                    type: "object",
                    properties: {
                        id_avaliacao: { type: "integer", example: 5 },
                        id_streamer: { type: "integer", example: 12 },
                        id_jogo: { type: "integer", example: 456 },
                        curtido: { type: "integer", enum: [0, 1], example: 1 },
                        ja_transmitido: { type: "integer", enum: [0, 1], example: 0 },
                        data_criacao: { type: "string", format: "date-time" },
                        data_atualizacao: { type: "string", format: "date-time" }
                    }
                },
                SalvarAvaliacaoInput: {
                    type: "object",
                    required: ["idStreamer", "idJogo"],
                    properties: {
                        idStreamer: { type: "integer", example: 12 },
                        idJogo: { type: "integer", example: 456 },
                        curtido: { type: "boolean", example: true },
                        jaTransmitido: { type: "boolean", example: false }
                    }
                },
                ToggleAvaliacaoInput: {
                    type: "object",
                    required: ["idStreamer", "idJogo", "tipo"],
                    properties: {
                        idStreamer: { type: "integer", example: 12 },
                        idJogo: { type: "integer", example: 456 },
                        tipo: {
                            type: "string",
                            enum: ["curtido", "transmitido"],
                            example: "curtido"
                        }
                    }
                },
                AvaliacaoSimulacaoInput: {
                    type: "object",
                    required: ["idUsuario", "idSimulacao"],
                    properties: {
                        idUsuario: { type: "integer", example: 12 },
                        idSimulacao: { type: "integer", example: 34 },
                        positiva: { type: "integer", enum: [0, 1], example: 1 },
                        negativa: { type: "integer", enum: [0, 1], example: 0 },
                        comentarios: { type: "string", nullable: true, maxLength: 255, example: "Preço competitivo para o nicho." }
                    }
                },
                AvaliacaoSimulacao: {
                    type: "object",
                    properties: {
                        idUsuario: { type: "integer", example: 12 },
                        idSimulacao: { type: "integer", example: 34 },
                        positiva: { type: "integer", enum: [0, 1], example: 1 },
                        negativa: { type: "integer", enum: [0, 1], example: 0 },
                        comentarios: { type: "string", nullable: true, maxLength: 255 }
                    }
                },
                LogUsuarioInput: {
                    type: "object",
                    required: ["idUsuario", "descricaoEvento"],
                    properties: {
                        idUsuario: { type: "integer", example: 12 },
                        idSessao: { type: "integer", nullable: true, example: 45 },
                        tipoEvento: { type: "string", maxLength: 50, example: "CLIQUE" },
                        descricaoEvento: {
                            type: "string",
                            maxLength: 200,
                            example: "Usuário clicou no botão \"Notificações\" na tela DashboardGeral"
                        }
                    }
                },
                LogUsuario: {
                    type: "object",
                    properties: {
                        idLog: { type: "integer", example: 101 },
                        idSessao: { type: "integer", example: 45 },
                        idUsuario: { type: "integer", example: 12 },
                        tipoEvento: { type: "string", example: "CLIQUE" },
                        descricaoEvento: { type: "string", example: "Usuário clicou no botão \"Notificações\" na tela DashboardGeral" }
                    }
                }
            }
        }
    },
    apis: [
        path.join(__dirname, "routes", "*.js")
            .split(path.sep)
            .join("/")
    ]
};

const especificacao = swaggerJsdoc(opcoes);

module.exports = especificacao;
