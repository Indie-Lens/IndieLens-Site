var grid = document.getElementById("grid");
var vazio = document.getElementById("vazio");
var modal = document.getElementById("modal");
var form = document.getElementById("form");
var modalTitulo = document.getElementById("modalTitulo");
var modalAnalise = document.getElementById("modalAnalise");

let prototipos = [];
let editandoId = null;
let prototipoAnaliseAtual = null;

function obterIdUsuario() {
    return sessionStorage.ID_USUARIO;
}

function escrita(texto) {
    var div = document.createElement("div");
    div.textContent = texto ?? "";
    return div.innerHTML;
}

function formatarPreco(valor) {
    if (valor === "" || valor === null || valor === undefined) {
        return "-";
    }
    return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatarData(dataTexto) {
    if (!dataTexto) return "-";
    var partes = String(dataTexto).slice(0, 10).split("-");
    if (partes.length !== 3) return dataTexto;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

async function extrairMensagemErro(res, fallback) {
    try {
        var texto = await res.text();
        if (!texto) return fallback;
        try {
            var json = JSON.parse(texto);
            return json.erro || json.message || fallback;
        } catch {
            return texto;
        }
    } catch {
        return fallback;
    }
}

function carregar() {
    var idUsuario = obterIdUsuario();
    if (!idUsuario) {
        prototipos = [];
        grid.innerHTML = "";
        vazio.textContent = "Sessão não encontrada. Faça login novamente para visualizar suas simulações.";
        vazio.hidden = false;
        return;
    }

    vazio.textContent = "Carregando simulações...";
    vazio.hidden = false;

    fetch(`/simularJogo/listar/${encodeURIComponent(idUsuario)}`)
        .then(async res => {
            if (!res.ok) {
                throw new Error(await extrairMensagemErro(res, "Erro ao listar simulações."));
            }
            return res.json();
        })
        .then(dados => {
            prototipos = Array.isArray(dados) ? dados : [];
            renderizar();
        })
        .catch(erro => {
            console.log(erro);
            prototipos = [];
            grid.innerHTML = "";
            vazio.textContent = "Não foi possível carregar suas simulações no momento.";
            vazio.hidden = false;
        });
}

function criarSeletorCatalogo({
    tipo,
    rotuloPopular,
    rotuloBusca,
    selecionadosEl,
    buscaEl,
    tituloListaEl,
    listaEl,
    avisoEl,
    ocultoEl
}) {
    let selecionados = [];
    let opcoesAtuais = [];
    let debounceTimer = null;
    let requisicaoId = 0;

    function mostrarAviso(texto) {
        if (!texto) {
            avisoEl.hidden = true;
            avisoEl.textContent = "";
            return;
        }
        avisoEl.hidden = false;
        avisoEl.textContent = texto;
    }

    function sincronizarValor() {
        ocultoEl.value = selecionados.join(", ");
    }

    function jaSelecionado(nome) {
        const chave = String(nome || "").trim().toLowerCase();
        return selecionados.some((item) => item.toLowerCase() === chave);
    }

    function renderizarSelecionados() {
        selecionadosEl.replaceChildren();
        selecionados.forEach((nome, indice) => {
            const chip = document.createElement("span");
            chip.className = "seletor-chip";

            const texto = document.createElement("span");
            texto.textContent = nome;

            const remover = document.createElement("button");
            remover.type = "button";
            remover.setAttribute("aria-label", `Remover ${nome}`);
            remover.textContent = "×";
            remover.addEventListener("click", () => {
                selecionados.splice(indice, 1);
                mostrarAviso("");
                sincronizarValor();
                renderizarSelecionados();
                renderizarLista();
            });

            chip.append(texto, remover);
            selecionadosEl.append(chip);
        });
    }

    function adicionarItem(nome) {
        const limpo = String(nome || "").trim();
        if (!limpo || jaSelecionado(limpo)) return;

        const proximoValor = [...selecionados, limpo].join(", ");
        if (proximoValor.length > 100) {
            mostrarAviso("Limite de 100 caracteres atingido para este campo.");
            return;
        }

        selecionados.push(limpo);
        mostrarAviso("");
        sincronizarValor();
        renderizarSelecionados();

        if (buscaEl.value.trim()) {
            buscaEl.value = "";
            carregarOpcoes("");
        } else {
            renderizarLista();
        }
    }

    function renderizarLista() {
        listaEl.replaceChildren();

        if (!opcoesAtuais.length) {
            const vazioEl = document.createElement("span");
            vazioEl.className = "seletor-estado-vazio";
            vazioEl.textContent = buscaEl.value.trim()
                ? "Nenhum resultado encontrado na base."
                : "Nenhuma opção disponível na base.";
            listaEl.append(vazioEl);
            return;
        }

        opcoesAtuais.forEach((item) => {
            const adicionado = jaSelecionado(item.nome);
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = adicionado ? "seletor-opcao adicionada" : "seletor-opcao";
            btn.disabled = adicionado;

            const nomeSpan = document.createElement("span");
            nomeSpan.textContent = adicionado ? `✓ ${item.nome}` : `+ ${item.nome}`;

            btn.append(nomeSpan);
            if (Number(item.total) > 0) {
                const qtdSpan = document.createElement("span");
                qtdSpan.className = "seletor-opcao-qtd";
                qtdSpan.textContent = Number(item.total).toLocaleString("pt-BR");
                btn.append(qtdSpan);
            }

            btn.addEventListener("click", () => adicionarItem(item.nome));
            listaEl.append(btn);
        });
    }

    async function carregarOpcoes(termo) {
        const idAtual = ++requisicaoId;
        const buscaLimpa = String(termo || "").trim();
        tituloListaEl.textContent = buscaLimpa ? rotuloBusca : rotuloPopular;

        try {
            const params = new URLSearchParams({
                tipo,
                q: buscaLimpa,
                limite: "12"
            });
            const res = await fetch(`/simularJogo/opcoes?${params.toString()}`);
            if (!res.ok) throw new Error("Erro ao consultar opções");
            const dados = await res.json();
            if (idAtual !== requisicaoId) return;

            opcoesAtuais = Array.isArray(dados) ? dados : [];
            renderizarLista();
        } catch (erro) {
            if (idAtual !== requisicaoId) return;
            opcoesAtuais = [];
            renderizarLista();
        }
    }

    buscaEl.addEventListener("input", () => {
        mostrarAviso("");
        clearTimeout(debounceTimer);
        const valor = buscaEl.value;
        debounceTimer = setTimeout(() => {
            carregarOpcoes(valor);
        }, 150);
    });

    buscaEl.addEventListener("keydown", (evento) => {
        if (evento.key === "Enter") {
            evento.preventDefault();
            const disponivel = opcoesAtuais.find((item) => !jaSelecionado(item.nome));
            if (disponivel) {
                adicionarItem(disponivel.nome);
            }
        }
    });

    return {
        definirValores(texto) {
            const vistos = new Set();
            selecionados = String(texto || "")
                .split(",")
                .map((s) => s.trim())
                .filter((s) => {
                    if (!s) return false;
                    const chave = s.toLowerCase();
                    if (vistos.has(chave)) return false;
                    vistos.add(chave);
                    return true;
                });
            buscaEl.value = "";
            mostrarAviso("");
            sincronizarValor();
            renderizarSelecionados();
            carregarOpcoes("");
        },
        obterValor() {
            return ocultoEl.value.trim();
        },
        mostrarErro(msg) {
            mostrarAviso(msg);
            buscaEl.focus();
        }
    };
}

const seletorTags = criarSeletorCatalogo({
    tipo: "tags",
    rotuloPopular: "Tags mais populares",
    rotuloBusca: "Tags encontradas na base",
    selecionadosEl: document.getElementById("tagSelecionados"),
    buscaEl: document.getElementById("tagBuscaInput"),
    tituloListaEl: document.getElementById("tagListaTitulo"),
    listaEl: document.getElementById("tagSugestoes"),
    avisoEl: document.getElementById("tagAviso"),
    ocultoEl: document.getElementById("tagValorOculto")
});

const seletorGeneros = criarSeletorCatalogo({
    tipo: "generos",
    rotuloPopular: "Gêneros mais populares",
    rotuloBusca: "Gêneros encontrados na base",
    selecionadosEl: document.getElementById("generoSelecionados"),
    buscaEl: document.getElementById("generoBuscaInput"),
    tituloListaEl: document.getElementById("generoListaTitulo"),
    listaEl: document.getElementById("generoSugestoes"),
    avisoEl: document.getElementById("generoAviso"),
    ocultoEl: document.getElementById("generoValorOculto")
});

function renderizar() {
    grid.innerHTML = "";
    vazio.textContent = "Nenhum protótipo cadastrado ainda.";
    vazio.hidden = prototipos.length > 0;

    for (let i = 0; i < prototipos.length; i++) {
        var p = prototipos[i];

        var card = document.createElement("article");
        card.className = "card";
        card.dataset.cardId = p.id;
        card.tabIndex = 0;
        card.setAttribute("role", "button");
        card.innerHTML = `
            <h3 class="card-titulo">${escrita(p.nome)}</h3>

            <div class="card-info">
                <div>Gênero: <span class="genero">${escrita(p.genero)}</span></div>
            </div>

            <div class="card-acoes">
                <button type="button" title="Excluir" aria-label="Excluir protótipo" data-excluir="${p.id}">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                        <path d="M10 11v6"></path>
                        <path d="M14 11v6"></path>
                        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                    </svg>
                </button>
            </div>
        `;
        grid.appendChild(card);
    }
}

function buscarPorId(id) {
    for (let i = 0; i < prototipos.length; i++) {
        if (Number(prototipos[i].id) === Number(id)) {
            return prototipos[i];
        }
    }
    return null;
}

grid.addEventListener("click", evento => {
    var botaoExcluir = evento.target.closest("button[data-excluir]");
    if (botaoExcluir) {
        deletar(Number(botaoExcluir.dataset.excluir));
        return;
    }

    var card = evento.target.closest(".card[data-card-id]");
    if (!card) return;

    abrirAnalise(buscarPorId(Number(card.dataset.cardId)));
});

grid.addEventListener("keydown", evento => {
    if (evento.key !== "Enter" && evento.key !== " ") return;
    if (evento.target.closest("button[data-excluir]")) return;

    var card = evento.target.closest(".card[data-card-id]");
    if (!card) return;

    evento.preventDefault();
    abrirAnalise(buscarPorId(Number(card.dataset.cardId)));
});

function abrirModal(proto) {
    if (!obterIdUsuario()) {
        alert("Sessão não encontrada. Redirecionando para o login.");
        window.location.href = "/login.html";
        return;
    }

    form.reset();
    editandoId = proto ? proto.id : null;
    modalTitulo.textContent = proto ? "Editar Jogo" : "Cadastrar Jogo";

    if (proto) {
        form.nome.value = proto.nome ?? "";
        form.preco.value = proto.preco ?? "";
        form.data.value = proto.data ? String(proto.data).slice(0, 10) : "";
        seletorTags.definirValores(proto.tag ?? "");
        seletorGeneros.definirValores(proto.genero ?? "");
    } else {
        seletorTags.definirValores("");
        seletorGeneros.definirValores("");
    }

    modal.hidden = false;
}

function fecharModal() {
    editandoId = null;
    form.reset();
    seletorTags.definirValores("");
    seletorGeneros.definirValores("");
    modal.hidden = true;
}

document.getElementById("btnCadastrar").addEventListener("click", () => abrirModal(null));
document.getElementById("btnCancelar").addEventListener("click", fecharModal);

form.addEventListener("submit", evento => {
    evento.preventDefault();

    var idUsuario = obterIdUsuario();
    if (!idUsuario) {
        alert("Sessão não encontrada. Redirecionando para o login.");
        window.location.href = "/login.html";
        return;
    }

    var tagSelecionada = seletorTags.obterValor();
    var generoSelecionado = seletorGeneros.obterValor();

    if (!tagSelecionada) {
        seletorTags.mostrarErro("Adicione ao menos uma tag da lista.");
        return;
    }
    if (!generoSelecionado) {
        seletorGeneros.mostrarErro("Adicione ao menos um gênero da lista.");
        return;
    }

    var corpo = {
        idUsuario: Number(idUsuario),
        nome: form.nome.value.trim(),
        preco: Number(form.preco.value),
        data: form.data.value,
        tag: tagSelecionada,
        genero: generoSelecionado
    };

    var url = editandoId ? `/simularJogo/atualizar/${editandoId}` : "/simularJogo/cadastrar";
    var metodo = editandoId ? "PUT" : "POST";

    fetch(url, {
        method: metodo,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corpo)
    })
        .then(async res => {
            if (!res.ok) {
                throw new Error(await extrairMensagemErro(res, "Não foi possível salvar o jogo."));
            }
            fecharModal();
            carregar();
        })
        .catch(erro => {
            console.log(erro);
            alert(erro.message || "Não foi possível salvar o jogo.");
        });
});

function deletar(id) {
    if (!confirm("Excluir este protótipo?")) return;

    fetch(`/simularJogo/deletar/${id}`, { method: "DELETE" })
        .then(async res => {
            if (!res.ok) {
                throw new Error(await extrairMensagemErro(res, "Erro ao excluir o protótipo."));
            }
            carregar();
        })
        .catch(erro => {
            console.log(erro);
            alert(erro.message || "Não foi possível excluir o protótipo.");
        });
}

function abrirAnalise(p) {
    if (!p) return;

    prototipoAnaliseAtual = p;

    document.getElementById("analiseNome").textContent = p.nome;
    document.getElementById("analisePreco").textContent = formatarPreco(p.preco);
    document.getElementById("analiseData").textContent = formatarData(p.data);
    document.getElementById("analiseTag").textContent = p.tag;
    document.getElementById("analiseGenero").textContent = p.genero;

    modalAnalise.hidden = false;
    document.getElementById("fecharAnalise").focus();
}

function fecharAnalise() {
    prototipoAnaliseAtual = null;
    modalAnalise.hidden = true;
}

document.getElementById("fecharAnalise").addEventListener("click", fecharAnalise);
document.getElementById("fecharAnaliseRodape").addEventListener("click", fecharAnalise);
document.getElementById("btnRealizarComparacao").addEventListener("click", () => {
    if (!prototipoAnaliseAtual) return;
    window.location.href = `./painelEspecifico.html?id=${encodeURIComponent(prototipoAnaliseAtual.id)}`;
});

modalAnalise.addEventListener("click", e => {
    if (e.target === modalAnalise) {
        fecharAnalise();
    }
});

document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
        if (!modalAnalise.hidden) {
            fecharAnalise();
        } else if (!modal.hidden) {
            fecharModal();
        }
    }
});

carregar();