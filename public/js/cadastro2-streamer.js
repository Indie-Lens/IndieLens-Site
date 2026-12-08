document.addEventListener("DOMContentLoaded", function () {
    const cadastroSalvo = lerCadastroEtapa1();
    if (!cadastroSalvo) {
        window.location.href = "cadastro.html";
        return;
    }

    if (cadastroSalvo.tipoUsuario !== "STREAMER") {
        window.location.href = "cadastro2-desenvolvedor.html";
        return;
    }

    const saudacaoEl = document.getElementById("saudacao-streamer");
    const nomeStreamer = String(cadastroSalvo.nome || "").trim();
    if (saudacaoEl) {
        saudacaoEl.textContent = nomeStreamer ? `Olá, ${nomeStreamer}` : "Olá, Streamer";
    }

    const form = document.getElementById("form-streamer");
    if (!form) return;

    form.setAttribute("novalidate", "novalidate");

    const feedbackEl = criarElementoFeedback(form);
    const botaoSubmit = form.querySelector('button[type="submit"]');

    const LIMITE_JOGOS = 5;
    const DEBOUNCE_MS = 500;
    const btnAbrirJogos = document.getElementById("btn-abrir-jogos");
    const textoBtnJogos = document.getElementById("texto-btn-jogos");
    const contadorJogos = document.getElementById("contador-jogos");
    const painelBuscaJogos = document.getElementById("painel-busca-jogos");
    const autocompleteContainer = document.getElementById("autocomplete-jogos");
    const inputBuscaJogo = document.getElementById("busca_jogos_favoritos");
    const listaSugestoes = document.getElementById("lista-sugestoes-jogos");
    const statusBusca = document.getElementById("status-busca-jogos");
    const jogosSelecionadosEl = document.getElementById("jogos-selecionados");
    const generosPreviewEl = document.getElementById("generos-favoritos-preview");
    const generosChipsEl = document.getElementById("generos-preview-chips");

    let jogosSelecionados = [];
    let sugestoesAtuais = [];
    let indiceSugestaoAtiva = -1;
    let timerBusca = null;
    let controllerBusca = null;
    let requisicaoBuscaId = 0;

    function fecharSugestoes() {
        if (!listaSugestoes) return;
        listaSugestoes.classList.remove("aberta");
        listaSugestoes.replaceChildren();
        sugestoesAtuais = [];
        indiceSugestaoAtiva = -1;
    }

    function destacarSugestaoAtiva() {
        if (!listaSugestoes) return;
        const itens = listaSugestoes.querySelectorAll(".sugestao-jogo-item");
        itens.forEach(function (item, idx) {
            item.classList.toggle("ativo", idx === indiceSugestaoAtiva);
        });
    }

    function extrairGenerosSelecionados() {
        const vistos = new Map();
        jogosSelecionados.forEach(function (jogo) {
            String(jogo.generos || "")
                .split(",")
                .map(function (g) { return g.trim(); })
                .filter(Boolean)
                .forEach(function (g) {
                    const chave = g.toLowerCase();
                    if (!vistos.has(chave)) {
                        vistos.set(chave, g);
                    }
                });
        });
        return Array.from(vistos.values()).slice(0, 8);
    }

    function atualizarUIFavoritos() {
        const qtd = jogosSelecionados.length;
        if (contadorJogos) {
            contadorJogos.textContent = `${qtd}/${LIMITE_JOGOS}`;
        }
        if (textoBtnJogos) {
            if (qtd === 0) {
                textoBtnJogos.textContent = "Adicionar jogos favoritos";
            } else if (qtd < LIMITE_JOGOS) {
                textoBtnJogos.textContent = "Adicionar mais jogos";
            } else {
                textoBtnJogos.textContent = "Limite de jogos atingido";
            }
        }

        if (inputBuscaJogo) {
            const atingiuLimite = qtd >= LIMITE_JOGOS;
            inputBuscaJogo.disabled = atingiuLimite;
            inputBuscaJogo.placeholder = atingiuLimite
                ? "Limite de 5 jogos atingido"
                : "Digite um jogo que você gosta...";
        }

        if (jogosSelecionadosEl) {
            jogosSelecionadosEl.replaceChildren();
            jogosSelecionadosEl.hidden = qtd === 0;
            jogosSelecionados.forEach(function (jogo) {
                const chip = document.createElement("span");
                chip.className = "jogo-chip";

                const nomeSpan = document.createElement("span");
                nomeSpan.textContent = jogo.nome;
                chip.appendChild(nomeSpan);

                const btnRemover = document.createElement("button");
                btnRemover.type = "button";
                btnRemover.className = "jogo-chip-remover";
                btnRemover.setAttribute("aria-label", `Remover ${jogo.nome}`);
                btnRemover.textContent = "×";
                btnRemover.addEventListener("click", function () {
                    jogosSelecionados = jogosSelecionados.filter(function (item) {
                        return item.idJogo !== jogo.idJogo;
                    });
                    if (statusBusca && jogosSelecionados.length < LIMITE_JOGOS) {
                        statusBusca.textContent = "";
                    }
                    atualizarUIFavoritos();
                });
                chip.appendChild(btnRemover);

                jogosSelecionadosEl.appendChild(chip);
            });
        }

        const generos = extrairGenerosSelecionados();
        if (generosPreviewEl && generosChipsEl) {
            generosChipsEl.replaceChildren();
            generosPreviewEl.hidden = generos.length === 0;
            generos.forEach(function (genero) {
                const badge = document.createElement("span");
                badge.className = "genero-preview-chip";
                badge.textContent = genero;
                generosChipsEl.appendChild(badge);
            });
        }
    }

    function adicionarJogoFavorito(jogo) {
        if (!jogo || !jogo.idJogo) return;
        if (jogosSelecionados.length >= LIMITE_JOGOS) {
            if (statusBusca) statusBusca.textContent = "Limite de 5 jogos atingido.";
            fecharSugestoes();
            return;
        }
        const jaExiste = jogosSelecionados.some(function (item) {
            return Number(item.idJogo) === Number(jogo.idJogo);
        });
        if (jaExiste) return;

        jogosSelecionados.push({
            idJogo: Number(jogo.idJogo),
            nome: String(jogo.nome || ""),
            generos: jogo.generos || ""
        });

        if (inputBuscaJogo) {
            inputBuscaJogo.value = "";
        }
        if (statusBusca) {
            statusBusca.textContent = jogosSelecionados.length >= LIMITE_JOGOS
                ? "Limite de 5 jogos atingido."
                : "";
        }
        fecharSugestoes();
        atualizarUIFavoritos();

        if (inputBuscaJogo && jogosSelecionados.length < LIMITE_JOGOS) {
            inputBuscaJogo.focus();
        }
    }

    function renderizarSugestoes(jogos) {
        if (!listaSugestoes || !statusBusca) return;
        listaSugestoes.replaceChildren();
        sugestoesAtuais = Array.isArray(jogos) ? jogos : [];
        indiceSugestaoAtiva = -1;

        if (sugestoesAtuais.length === 0) {
            const vazio = document.createElement("li");
            vazio.className = "sugestao-jogo-vazio";
            vazio.textContent = "Nenhum jogo encontrado com esse nome.";
            listaSugestoes.appendChild(vazio);
            listaSugestoes.classList.add("aberta");
            statusBusca.textContent = "";
            return;
        }

        sugestoesAtuais.forEach(function (jogo, idx) {
            const jaSelecionado = jogosSelecionados.some(function (item) {
                return Number(item.idJogo) === Number(jogo.idJogo);
            });

            const li = document.createElement("li");
            li.className = "sugestao-jogo-item" + (jaSelecionado ? " selecionado" : "");
            li.setAttribute("role", "option");
            li.dataset.indice = String(idx);

            const nomeSpan = document.createElement("span");
            nomeSpan.className = "sugestao-jogo-nome";
            nomeSpan.textContent = jogo.nome || "";
            li.appendChild(nomeSpan);

            const metaSpan = document.createElement("span");
            metaSpan.className = "sugestao-jogo-meta";
            if (jaSelecionado) {
                metaSpan.textContent = "Adicionado";
            } else if (jogo.generos) {
                metaSpan.textContent = String(jogo.generos).split(",").slice(0, 2).join(", ");
            }
            li.appendChild(metaSpan);

            if (!jaSelecionado) {
                li.addEventListener("mousedown", function (e) {
                    e.preventDefault();
                    adicionarJogoFavorito(jogo);
                });
            }

            listaSugestoes.appendChild(li);
        });

        listaSugestoes.classList.add("aberta");
        statusBusca.textContent = "";
    }

    if (btnAbrirJogos && painelBuscaJogos) {
        btnAbrirJogos.addEventListener("click", function () {
            const abrir = painelBuscaJogos.hidden;
            painelBuscaJogos.hidden = !abrir;
            btnAbrirJogos.setAttribute("aria-expanded", String(abrir));
            if (abrir && inputBuscaJogo && !inputBuscaJogo.disabled) {
                inputBuscaJogo.focus();
            } else if (!abrir) {
                fecharSugestoes();
            }
        });
    }

    if (inputBuscaJogo) {
        inputBuscaJogo.addEventListener("input", function () {
            const termo = inputBuscaJogo.value.trim();
            clearTimeout(timerBusca);

            if (controllerBusca) {
                controllerBusca.abort();
                controllerBusca = null;
            }

            if (jogosSelecionados.length >= LIMITE_JOGOS) {
                fecharSugestoes();
                if (statusBusca) statusBusca.textContent = "Limite de 5 jogos atingido.";
                return;
            }

            if (termo.length === 0) {
                if (statusBusca) statusBusca.textContent = "";
                fecharSugestoes();
                return;
            }

            if (termo.length < 2) {
                if (statusBusca) statusBusca.textContent = "Digite pelo menos 2 caracteres para buscar...";
                fecharSugestoes();
                return;
            }

            if (statusBusca) statusBusca.textContent = "Aguardando você parar de digitar...";

            timerBusca = setTimeout(async function () {
                const reqAtual = ++requisicaoBuscaId;
                controllerBusca = new AbortController();
                if (statusBusca) statusBusca.textContent = "Buscando jogos no catálogo...";

                try {
                    const res = await fetch(
                        `/jogos/buscar-nome?termo=${encodeURIComponent(termo)}&limit=10`,
                        { signal: controllerBusca.signal }
                    );
                    if (!res.ok) throw new Error("Falha ao buscar jogos");
                    const json = await res.json();
                    if (reqAtual !== requisicaoBuscaId) return;
                    renderizarSugestoes(json.jogos || []);
                } catch (erro) {
                    if (erro && erro.name === "AbortError") return;
                    if (reqAtual !== requisicaoBuscaId) return;
                    console.error("Erro ao buscar jogos favoritos:", erro);
                    if (statusBusca) statusBusca.textContent = "Não foi possível consultar os jogos no momento.";
                    fecharSugestoes();
                }
            }, DEBOUNCE_MS);
        });

        inputBuscaJogo.addEventListener("keydown", function (e) {
            if (!listaSugestoes || !listaSugestoes.classList.contains("aberta") || sugestoesAtuais.length === 0) {
                if (e.key === "Enter") {
                    e.preventDefault();
                }
                return;
            }

            if (e.key === "ArrowDown") {
                e.preventDefault();
                indiceSugestaoAtiva = (indiceSugestaoAtiva + 1) % sugestoesAtuais.length;
                destacarSugestaoAtiva();
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                indiceSugestaoAtiva = (indiceSugestaoAtiva - 1 + sugestoesAtuais.length) % sugestoesAtuais.length;
                destacarSugestaoAtiva();
            } else if (e.key === "Enter") {
                e.preventDefault();
                const escolhido = indiceSugestaoAtiva >= 0
                    ? sugestoesAtuais[indiceSugestaoAtiva]
                    : sugestoesAtuais.find(function (j) {
                        return !jogosSelecionados.some(function (s) { return Number(s.idJogo) === Number(j.idJogo); });
                    });
                if (escolhido) adicionarJogoFavorito(escolhido);
            } else if (e.key === "Escape") {
                fecharSugestoes();
            }
        });
    }

    document.addEventListener("click", function (e) {
        if (autocompleteContainer && !autocompleteContainer.contains(e.target)) {
            fecharSugestoes();
        }
    });

    atualizarUIFavoritos();

    form.addEventListener("submit", async function (e) {
        e.preventDefault();
        limparFeedback(feedbackEl);

        const nomeTwitch = document.getElementById("nome_twitch").value.trim();
        const urlCanal = document.getElementById("url_canal").value.trim();

        if (!nomeTwitch || !urlCanal) {
            exibirFeedback(feedbackEl, "Preencha todos os campos obrigatórios para continuar.", "erro");
            return;
        }

        if (nomeTwitch.length > 50) {
            exibirFeedback(feedbackEl, "O nome da Twitch deve ter no máximo 50 caracteres.", "erro");
            return;
        }

        if (!validarUrlSemProtocolo(urlCanal) || urlCanal.length > 255) {
            exibirFeedback(
                feedbackEl,
                "Informe uma URL do canal válida, sem espaços e contendo ponto (ex: twitch.tv/seucanal).",
                "erro"
            );
            return;
        }

        if (botaoSubmit) {
            botaoSubmit.disabled = true;
            botaoSubmit.textContent = "CADASTRANDO...";
        }

        try {
            const resposta = await fetch("/usuarios/cadastrarUsuario", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    nomeServer: cadastroSalvo.nome,
                    emailServer: cadastroSalvo.email,
                    tipoServer: cadastroSalvo.tipoUsuario,
                    senhaServer: cadastroSalvo.senha,
                    nomeTwitchServer: nomeTwitch,
                    urlCanalServer: urlCanal,
                    jogosFavoritosServer: jogosSelecionados.map(function (jogo) { return jogo.idJogo; })
                })
            });

            if (resposta.ok) {
                sessionStorage.removeItem("cadastro");
                exibirFeedback(feedbackEl, "Cadastro realizado com sucesso! Redirecionando para o login...", "sucesso");
                setTimeout(function () {
                    window.location.href = "login.html";
                }, 600);
                return;
            }

            const mensagemErro = await extrairMensagemErro(resposta);
            exibirFeedback(feedbackEl, mensagemErro, "erro");
        } catch (erro) {
            console.error("Erro ao cadastrar streamer:", erro);
            exibirFeedback(feedbackEl, "Erro de conexão com o servidor. Tente novamente.", "erro");
        } finally {
            if (botaoSubmit) {
                botaoSubmit.disabled = false;
                botaoSubmit.textContent = "CADASTRAR";
            }
        }
    });
});

function normalizarTipoEtapa1(valor) {
    const chave = String(valor || "").trim().toUpperCase();
    if (chave === "STREAMER" || chave === "4" || chave === "1") return "STREAMER";
    if (chave === "LEAD" || chave === "3" || chave === "2") return "LEAD";
    return null;
}

function lerCadastroEtapa1() {
    const raw = sessionStorage.getItem("cadastro");
    if (!raw) return null;

    try {
        const dados = JSON.parse(raw);
        const tipoUsuario = normalizarTipoEtapa1(dados && (dados.tipoUsuario || dados.perfil));
        if (!dados || !dados.nome || !dados.email || !dados.senha || !tipoUsuario) {
            return null;
        }
        return { ...dados, tipoUsuario };
    } catch (e) {
        return null;
    }
}

function validarUrlSemProtocolo(url) {
    if (!url || /\s/.test(url)) return false;
    return url.includes(".");
}

function criarElementoFeedback(form) {
    const existente = document.getElementById("mensagem_feedback");
    if (existente) return existente;

    const p = document.createElement("p");
    p.id = "mensagem_feedback";
    p.setAttribute("role", "alert");
    p.setAttribute("aria-live", "polite");
    p.style.display = "none";
    p.style.width = "100%";
    p.style.padding = "10px 12px";
    p.style.fontSize = "14px";
    p.style.fontWeight = "700";
    p.style.textAlign = "center";
    p.style.borderRadius = "4px";

    const botao = form.querySelector('button[type="submit"]');
    if (botao) {
        form.insertBefore(p, botao);
    } else {
        form.appendChild(p);
    }
    return p;
}

function exibirFeedback(el, mensagem, tipo) {
    el.textContent = mensagem;
    el.style.display = "block";
    if (tipo === "sucesso") {
        el.style.backgroundColor = "rgba(156, 255, 0, 0.14)";
        el.style.border = "1px solid #9cff00";
        el.style.color = "#9cff00";
    } else {
        el.style.backgroundColor = "rgba(255, 51, 51, 0.14)";
        el.style.border = "1px solid #ff4d4d";
        el.style.color = "#ff8080";
    }
}

function limparFeedback(el) {
    el.textContent = "";
    el.style.display = "none";
}

async function extrairMensagemErro(resposta) {
    const texto = await resposta.text();
    if (!texto) {
        return "Não foi possível concluir o cadastro. Verifique os dados e tente novamente.";
    }
    try {
        const json = JSON.parse(texto);
        return json.mensagem || json.erro || texto;
    } catch (e) {
        return texto;
    }
}
