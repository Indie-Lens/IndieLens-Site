const sidebarHost = document.getElementById("sidebar");

fetch("./sidebarLeadGame.html")
    .then((response) => {
        if (!response.ok) throw new Error("Não foi possível carregar a navegação do LeadGame.");
        return response.text();
    })
    .then((sidebarMarkup) => {
        sidebarHost.innerHTML = sidebarMarkup;
        const currentPath = window.location.pathname.toLowerCase();
        sidebarHost.querySelectorAll(".opcao[href]").forEach((link) => {
            if (new URL(link.href, window.location.href).pathname.toLowerCase() === currentPath) {
                link.classList.add("active");
            }
        });
    })
    .catch((error) => console.error(error));

window.abrirNotificacoes = () => {
    const panel = document.getElementById("barraNotificacoes");
    if (panel) {
        panel.style.display = "block";
        panel.classList.add("notificacoes-abertas");
    }
    if (typeof window.carregarNotificacoes === "function") {
        window.carregarNotificacoes(true);
    }
};

window.fecharNotificacoes = () => {
    const panel = document.getElementById("barraNotificacoes");
    if (panel) {
        panel.style.display = "none";
        panel.classList.remove("notificacoes-abertas");
    }
};

window.abrirMenuMobile = () => {
    document.querySelector("#sidebar .left-container")?.classList.add("menu-aberto");
    document.querySelector("#sidebar .fundo-menu")?.classList.add("menu-aberto");
};

window.fecharMenuMobile = () => {
    document.querySelector("#sidebar .left-container")?.classList.remove("menu-aberto");
    document.querySelector("#sidebar .fundo-menu")?.classList.remove("menu-aberto");
};

async function carregarPrototipos() {
    const idUsuario = sessionStorage.ID_USUARIO;
    if (!idUsuario) {
        return { erro: "Sessão não encontrada. Faça login para visualizar suas simulações.", itens: [] };
    }

    try {
        const resposta = await fetch(`/simularJogo/listar/${encodeURIComponent(idUsuario)}`);
        if (!resposta.ok) {
            return { erro: "Não foi possível carregar suas simulações do servidor.", itens: [] };
        }
        const dados = await resposta.json();
        return { erro: null, itens: Array.isArray(dados) ? dados : [] };
    } catch {
        return { erro: "Erro de conexão ao buscar suas simulações.", itens: [] };
    }
}

function normalizar(texto) {
    return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function lerPreco(valor) {
    if (typeof valor === "number") return Number.isFinite(valor) ? valor : 0;
    const texto = String(valor || "").trim().replace(/[^\d,.-]/g, "");
    if (texto.includes(",")) return Number(texto.replace(/\./g, "").replace(",", ".")) || 0;
    return Number(texto) || 0;
}

function dadosDoPrototipo(prototipo) {
    const precoInformado = prototipo.preco ?? prototipo.preco_estimado ?? prototipo.preco_sugerido;
    return {
        nome: prototipo.nome || prototipo.nome_projeto || "Protótipo sem nome",
        preco: precoInformado === "" || precoInformado === null || precoInformado === undefined ? null : lerPreco(precoInformado),
        data: prototipo.data || prototipo.data_lancamento || "",
        tag: prototipo.tag || prototipo.tags || "",
        genero: prototipo.genero || prototipo.generos || ""
    };
}

function formatarMoeda(valor) {
    return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatarNumero(valor) {
    return Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

function formatarCompacto(valor) {
    return new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(valor);
}

function preencherSelect(select, opcoes, valorSelecionado) {
    select.replaceChildren();
    opcoes.forEach((opcao, indice) => {
        const option = document.createElement("option");
        option.value = String(indice);
        option.textContent = opcao.label;
        select.append(option);
    });
    select.value = String(valorSelecionado);
}

function detectarGenero(genero) {
    const valor = String(genero || "").trim();
    return valor || null;
}

let listaPrototipos = [];
const prototipoSelect = document.getElementById("prototipoSelecionado");
const margemPrecoInput = document.getElementById("margemPreco");
const botaoBuscar = document.getElementById("buscarJogos");
const resultados = document.getElementById("resultadosComparacao");
const mensagemPainel = document.getElementById("mensagemPainel");
const generoPrototipoEl = document.getElementById("generoPrototipo");
const parametros = new URLSearchParams(window.location.search);
let indicePrototipo = 0;
let generoAtivo = null;
let requisicaoComparacaoId = 0;

function definirEstadoSelect(texto) {
    const option = document.createElement("option");
    option.textContent = texto;
    prototipoSelect.replaceChildren(option);
}

function preencherPrototipos() {
    if (!listaPrototipos.length) {
        definirEstadoSelect("Nenhum protótipo simulado");
        return;
    }
    preencherSelect(prototipoSelect, listaPrototipos.map((prototipo, indice) => {
        const dados = dadosDoPrototipo(prototipo);
        return { label: dados.nome, value: indice };
    }), indicePrototipo);
}

function criarCelula(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    elemento.textContent = texto;
    return elemento;
}

function renderizarTabela(melhores = [], piores = []) {
    const tabela = document.getElementById("tabelaJogos");
    tabela.replaceChildren();
    const linhas = [
        ...melhores.map((jogo) => ({ jogo, grupo: "Maior aprovação" })),
        ...piores.map((jogo) => ({ jogo, grupo: "Menor aprovação" }))
    ];

    if (!linhas.length) {
        const linha = document.createElement("tr");
        const celula = criarCelula("td", "", "Nenhum jogo encontrado com esse gênero e preço.");
        celula.colSpan = 4;
        linha.append(celula);
        tabela.append(linha);
    }

    linhas.forEach(({ jogo, grupo }) => {
        const linha = document.createElement("tr");
        const celulaJogo = document.createElement("td");
        celulaJogo.textContent = jogo.nome;
        linha.append(
            celulaJogo,
            criarCelula("td", "", formatarMoeda(jogo.preco)),
            criarCelula("td", "taxa-avaliacao", `${formatarNumero(jogo.aprovacao)}%`)
        );
        const grupoCelula = document.createElement("td");
        grupoCelula.textContent = grupo;
        linha.append(grupoCelula);
        tabela.append(linha);
    });
    document.querySelector(".contador-referencias").textContent = `${linhas.length} jogos`;
}

function atualizarControlesPrototipo() {
    const selecionado = listaPrototipos[indicePrototipo];
    if (!selecionado) return;

    const dados = dadosDoPrototipo(selecionado);
    generoAtivo = detectarGenero(dados.genero);
    generoPrototipoEl.textContent = generoAtivo || "Gênero não identificado";

    const precoValido = dados.preco !== null && dados.preco > 0;
    botaoBuscar.disabled = !precoValido || !generoAtivo;
    mensagemPainel.hidden = false;
    resultados.hidden = true;
    mensagemPainel.textContent = !generoAtivo
        ? "Não foi possível identificar o gênero do protótipo para buscar jogos iguais."
        : !precoValido
            ? "Informe o preço do protótipo para liberar a busca."
            : "Escolha a diferença de preço e clique em “Buscar jogos”.";
}

async function renderizar() {
    if (!listaPrototipos[indicePrototipo] || !generoAtivo) return;

    const prototipo = dadosDoPrototipo(listaPrototipos[indicePrototipo]);
    const preco = prototipo.preco;
    const margem = Math.min(100, Math.max(0, Number(margemPrecoInput.value) || 0));
    const idAtual = ++requisicaoComparacaoId;

    botaoBuscar.disabled = true;
    mensagemPainel.hidden = false;
    mensagemPainel.textContent = "Buscando jogos no banco...";
    resultados.hidden = true;

    try {
        const params = new URLSearchParams({
            genero: generoAtivo,
            preco: String(preco),
            margem: String(margem)
        });
        const resposta = await fetch(`/dashboard/lead-especifico?${params.toString()}`);
        if (!resposta.ok) {
            throw new Error("Erro ao consultar jogos semelhantes.");
        }
        const dados = await resposta.json();
        if (idAtual !== requisicaoComparacaoId) return;

        const totalJogos = Number(dados.totalJogos) || 0;
        const precoMedio = Number(dados.precoMedio) || 0;
        const aprovacaoMedia = Number(dados.mediaAprovacao) || 0;

        document.getElementById("nomePrototipo").textContent = prototipo.nome;
        document.getElementById("detalhesPrototipo").textContent = [prototipo.genero, prototipo.tag].filter(Boolean).join(" · ") || "Protótipo simulado";
        document.getElementById("precoPrototipo").textContent = formatarMoeda(preco);
        document.getElementById("precoMedio").textContent = totalJogos > 0 ? formatarMoeda(precoMedio) : "—";
        document.getElementById("tituloRecorte").textContent = `Jogos de ${generoAtivo}`;
        document.getElementById("contextoRecorte").textContent = `Mesmo gênero · até ${formatarNumero(margem)}% de diferença no preço`;
        document.getElementById("qtdJogos").textContent = formatarNumero(totalJogos);
        document.getElementById("mediaAprovacao").textContent = totalJogos > 0 ? `${formatarNumero(aprovacaoMedia)}%` : "—";
        renderizarTabela(dados.melhores, dados.piores);
        resultados.hidden = false;
        mensagemPainel.hidden = true;
    } catch (erro) {
        if (idAtual !== requisicaoComparacaoId) return;
        console.error("Erro no painel específico:", erro);
        mensagemPainel.hidden = false;
        mensagemPainel.textContent = "Não foi possível carregar os jogos comparáveis do servidor.";
        resultados.hidden = true;
    } finally {
        if (idAtual === requisicaoComparacaoId) {
            botaoBuscar.disabled = false;
        }
    }
}

async function inicializarPainelEspecifico() {
    prototipoSelect.disabled = true;
    margemPrecoInput.disabled = true;
    botaoBuscar.disabled = true;
    resultados.hidden = true;
    definirEstadoSelect("Carregando simulações...");
    generoPrototipoEl.textContent = "Carregando...";
    mensagemPainel.hidden = false;
    mensagemPainel.textContent = "Carregando suas simulações...";

    const { erro, itens } = await carregarPrototipos();
    listaPrototipos = itens;

    if (erro) {
        definirEstadoSelect(sessionStorage.ID_USUARIO ? "Erro ao carregar" : "Sessão não iniciada");
        generoPrototipoEl.textContent = sessionStorage.ID_USUARIO ? "Indisponível" : "Sessão não encontrada";
        mensagemPainel.textContent = erro;
        return;
    }

    if (!listaPrototipos.length) {
        preencherPrototipos();
        generoPrototipoEl.textContent = "Aguardando protótipo";
        mensagemPainel.textContent = "Cadastre e simule um protótipo para liberar a busca.";
        return;
    }

    const indiceInicial = Number(parametros.get("prototipo"));
    const idParam = Number(parametros.get("id"));
    if (Number.isInteger(idParam) && idParam > 0) {
        const encontrado = listaPrototipos.findIndex((item) => Number(item.id) === idParam);
        indicePrototipo = encontrado >= 0 ? encontrado : 0;
    } else {
        indicePrototipo = Number.isInteger(indiceInicial) && indiceInicial >= 0 && indiceInicial < listaPrototipos.length ? indiceInicial : 0;
    }

    prototipoSelect.disabled = false;
    margemPrecoInput.disabled = false;
    preencherPrototipos();
    atualizarControlesPrototipo();
}

prototipoSelect.addEventListener("change", () => {
    indicePrototipo = Number(prototipoSelect.value);
    atualizarControlesPrototipo();
});

margemPrecoInput.addEventListener("input", () => {
    margemPrecoInput.value = Math.min(100, Math.max(0, Number(margemPrecoInput.value) || 0));
    mensagemPainel.hidden = false;
    resultados.hidden = true;
    mensagemPainel.textContent = "Clique em “Buscar jogos” para ver os resultados.";
});

botaoBuscar.addEventListener("click", renderizar);

inicializarPainelEspecifico();

if (window.lucide) lucide.createIcons();
