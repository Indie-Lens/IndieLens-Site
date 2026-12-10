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
        if (typeof window.atualizarUsuarioSidebar === "function") {
            window.atualizarUsuarioSidebar(sidebarHost);
        }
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
const editPrecoInput = document.getElementById("editPreco");
const editDataInput = document.getElementById("editData");
const editTagInput = document.getElementById("editTag");
const editGeneroInput = document.getElementById("editGenero");
const botaoSalvar = document.getElementById("salvarSimulacao");
const statusSalvar = document.getElementById("statusSalvar");
const margemPrecoInput = document.getElementById("margemPreco");
const botaoBuscar = document.getElementById("buscarJogos");
const resultados = document.getElementById("resultadosComparacao");
const mensagemPainel = document.getElementById("mensagemPainel");
const comparacaoPrecoPrototipoEl = document.getElementById("comparacaoPrecoPrototipo");
const qtdJogosEl = document.getElementById("qtdJogos");
const mediaAprovacaoEl = document.getElementById("mediaAprovacao");
const parametros = new URLSearchParams(window.location.search);
let indicePrototipo = 0;
let requisicaoComparacaoId = 0;
let avaliacaoAtual = null;
let votoSelecionadoModal = null;

const btnAvaliarSimulacao = document.getElementById("btnAvaliarSimulacao");
const resumoAvaliacaoSalva = document.getElementById("resumoAvaliacaoSalva");
const modalAvaliacaoSimulacao = document.getElementById("modalAvaliacaoSimulacao");
const subtituloModalAvaliacao = document.getElementById("subtituloModalAvaliacao");
const fecharModalAvaliacao = document.getElementById("fecharModalAvaliacao");
const btnCurtirSimulacao = document.getElementById("btnCurtirSimulacao");
const btnDislikeSimulacao = document.getElementById("btnDislikeSimulacao");
const comentarioAvaliacaoSimulacao = document.getElementById("comentarioAvaliacaoSimulacao");
const contadorComentarioAvaliacao = document.getElementById("contadorComentarioAvaliacao");
const erroModalAvaliacao = document.getElementById("erroModalAvaliacao");
const btnExcluirAvaliacaoSimulacao = document.getElementById("btnExcluirAvaliacaoSimulacao");
const btnCancelarAvaliacaoSimulacao = document.getElementById("btnCancelarAvaliacaoSimulacao");
const btnSalvarAvaliacaoSimulacao = document.getElementById("btnSalvarAvaliacaoSimulacao");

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

function formatarDataInput(valor) {
    const texto = String(valor || "").trim();
    const match = texto.match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : "";
}

function definirStatusSalvar(texto, tipo = "") {
    statusSalvar.textContent = texto;
    statusSalvar.className = tipo ? `status-salvar ${tipo}` : "status-salvar";
}

function definirCamposEdicaoDesabilitados(desabilitado) {
    editPrecoInput.disabled = desabilitado;
    editDataInput.disabled = desabilitado;
    editTagInput.disabled = desabilitado;
    editGeneroInput.disabled = desabilitado;
    botaoSalvar.disabled = desabilitado;
}

function criarCelula(tag, classe, texto) {
    const elemento = document.createElement(tag);
    if (classe) elemento.className = classe;
    elemento.textContent = texto;
    return elemento;
}

function criarCelulaPreco(precoJogo, precoPrototipo) {
    const celula = document.createElement("td");
    celula.className = "col-num";

    const conteudo = document.createElement("div");
    conteudo.className = "celula-preco-comparacao";

    const valorSpan = document.createElement("span");
    valorSpan.textContent = formatarMoeda(precoJogo);
    conteudo.append(valorSpan);

    const diff = Number(precoJogo) - Number(precoPrototipo);
    const seta = document.createElement("span");
    if (diff > 0.01) {
        seta.className = "preco-seta acima";
        seta.textContent = "▲";
        seta.title = "Acima do preço do seu protótipo";
    } else if (diff < -0.01) {
        seta.className = "preco-seta abaixo";
        seta.textContent = "▼";
        seta.title = "Abaixo do preço do seu protótipo";
    } else {
        seta.className = "preco-seta neutro";
        seta.textContent = "•";
        seta.title = "Mesmo preço do seu protótipo";
    }
    conteudo.append(seta);
    celula.append(conteudo);
    return celula;
}

function criarCelulaQtdAvaliacoes(qtdAvaliacoes) {
    const celula = document.createElement("td");
    celula.className = "col-num";
    const total = Number(qtdAvaliacoes) || 0;
    celula.textContent = total.toLocaleString("pt-BR");
    return celula;
}

function criarCelulaAprovacao(aprovacao) {
    const valor = Number(aprovacao) || 0;
    const celula = document.createElement("td");
    if (valor >= 70) {
        celula.className = "col-num taxa-avaliacao alta";
        celula.textContent = `▲ ${formatarNumero(valor)}%`;
    } else if (valor >= 50) {
        celula.className = "col-num taxa-avaliacao media";
        celula.textContent = `${formatarNumero(valor)}%`;
    } else {
        celula.className = "col-num taxa-avaliacao baixa";
        celula.textContent = `▼ ${formatarNumero(valor)}%`;
    }
    return celula;
}

function montarUrlPaginaJogo(jogo) {
    const params = new URLSearchParams();
    if (jogo && jogo.idJogo) {
        params.set("id", String(jogo.idJogo));
    }
    if (jogo && jogo.nome) {
        params.set("jogo", String(jogo.nome));
    }
    return `/pagJogo.html?${params.toString()}`;
}

function renderizarListaJogos(tabela, lista = [], precoPrototipo = 0, mensagemVazia = "Nenhum jogo encontrado neste recorte.") {
    tabela.replaceChildren();

    if (!Array.isArray(lista) || !lista.length) {
        const linha = document.createElement("tr");
        const celula = criarCelula("td", "celula-vazia-tabela", mensagemVazia);
        celula.colSpan = 4;
        linha.append(celula);
        tabela.append(linha);
        return;
    }

    lista.forEach((jogo) => {
        const linha = document.createElement("tr");
        const urlJogo = montarUrlPaginaJogo(jogo);
        linha.className = "linha-jogo-clicavel";
        linha.addEventListener("click", (evento) => {
            if (evento.target.closest("a")) return;
            window.location.href = urlJogo;
        });

        const celulaJogo = document.createElement("td");
        const linkJogo = document.createElement("a");
        linkJogo.className = "link-jogo-comparacao";
        linkJogo.href = urlJogo;
        linkJogo.textContent = jogo.nome || "Jogo sem nome";
        linkJogo.title = `Abrir página de ${jogo.nome || "jogo"}`;
        celulaJogo.append(linkJogo);

        linha.append(
            celulaJogo,
            criarCelulaPreco(jogo.preco, precoPrototipo),
            criarCelulaQtdAvaliacoes(jogo.qtdAvaliacoes),
            criarCelulaAprovacao(jogo.aprovacao)
        );
        tabela.append(linha);
    });
}

function renderizarTabela(melhores = [], piores = [], precoPrototipo = 0) {
    renderizarListaJogos(
        document.getElementById("tabelaMelhores"),
        melhores,
        precoPrototipo,
        "Nenhum jogo encontrado com maior aprovação neste recorte."
    );
    renderizarListaJogos(
        document.getElementById("tabelaPiores"),
        piores,
        precoPrototipo,
        "Nenhum jogo encontrado com menor aprovação neste recorte."
    );
}

function obterValoresFormulario() {
    const precoTexto = editPrecoInput.value.trim();
    const preco = precoTexto === "" ? NaN : Number(precoTexto);
    return {
        preco,
        data: editDataInput.value.trim(),
        tag: editTagInput.value.trim(),
        genero: detectarGenero(editGeneroInput.value)
    };
}

function atualizarEstadoBusca(ocultarResultados = false) {
    const selecionado = listaPrototipos[indicePrototipo];
    if (!selecionado) {
        botaoBuscar.disabled = true;
        return;
    }

    const { preco, genero } = obterValoresFormulario();
    const precoValido = Number.isFinite(preco) && preco > 0;
    botaoBuscar.disabled = !precoValido || !genero;

    if (ocultarResultados) {
        resultados.hidden = true;
        if (!genero) {
            mensagemPainel.hidden = false;
            mensagemPainel.textContent = "Informe o gênero do protótipo para buscar jogos semelhantes.";
        } else if (!precoValido) {
            mensagemPainel.hidden = false;
            mensagemPainel.textContent = "Informe um preço maior que zero para liberar a busca.";
        } else {
            mensagemPainel.hidden = true;
            mensagemPainel.textContent = "";
        }
    }
}

function atualizarResumoAvaliacao() {
    if (!avaliacaoAtual || (!avaliacaoAtual.positiva && !avaliacaoAtual.negativa && !avaliacaoAtual.comentarios)) {
        resumoAvaliacaoSalva.hidden = true;
        resumoAvaliacaoSalva.textContent = "";
        btnAvaliarSimulacao.textContent = "Avaliar simulação";
        return;
    }

    const partes = [];
    if (Number(avaliacaoAtual.positiva) === 1) partes.push("Curtida");
    if (Number(avaliacaoAtual.negativa) === 1) partes.push("Dislike");
    if (avaliacaoAtual.comentarios) partes.push(`"${avaliacaoAtual.comentarios}"`);
    resumoAvaliacaoSalva.textContent = `Sua avaliação: ${partes.join(" · ")}`;
    resumoAvaliacaoSalva.hidden = false;
    btnAvaliarSimulacao.textContent = "Editar avaliação";
}

async function carregarAvaliacaoSimulacao() {
    const selecionado = listaPrototipos[indicePrototipo];
    const idUsuario = Number(sessionStorage.ID_USUARIO);
    if (!selecionado || !selecionado.id || !Number.isInteger(idUsuario) || idUsuario <= 0) {
        avaliacaoAtual = null;
        atualizarResumoAvaliacao();
        return;
    }

    try {
        const res = await fetch(`/simularJogo/avaliacao/${encodeURIComponent(selecionado.id)}/${encodeURIComponent(idUsuario)}`);
        if (!res.ok) throw new Error();
        avaliacaoAtual = await res.json();
    } catch {
        avaliacaoAtual = null;
    }
    atualizarResumoAvaliacao();
}

function atualizarBotoesVotoModal() {
    const curtiu = votoSelecionadoModal === "positiva";
    const dislike = votoSelecionadoModal === "negativa";
    btnCurtirSimulacao.classList.toggle("ativo", curtiu);
    btnCurtirSimulacao.setAttribute("aria-pressed", String(curtiu));
    btnDislikeSimulacao.classList.toggle("ativo", dislike);
    btnDislikeSimulacao.setAttribute("aria-pressed", String(dislike));
}

function atualizarContadorComentario() {
    const len = comentarioAvaliacaoSimulacao.value.length;
    contadorComentarioAvaliacao.textContent = `${len} / 255`;
}

function abrirModalAvaliacao() {
    const selecionado = listaPrototipos[indicePrototipo];
    if (!selecionado) return;

    const dados = dadosDoPrototipo(selecionado);
    subtituloModalAvaliacao.textContent = `Protótipo: ${dados.nome}`;
    erroModalAvaliacao.hidden = true;
    erroModalAvaliacao.textContent = "";

    const existe = avaliacaoAtual && (Number(avaliacaoAtual.positiva) === 1 || Number(avaliacaoAtual.negativa) === 1 || avaliacaoAtual.comentarios);
    if (Number(avaliacaoAtual?.positiva) === 1) {
        votoSelecionadoModal = "positiva";
    } else if (Number(avaliacaoAtual?.negativa) === 1) {
        votoSelecionadoModal = "negativa";
    } else {
        votoSelecionadoModal = null;
    }
    comentarioAvaliacaoSimulacao.value = avaliacaoAtual?.comentarios || "";
    btnExcluirAvaliacaoSimulacao.hidden = !existe;

    atualizarBotoesVotoModal();
    atualizarContadorComentario();
    modalAvaliacaoSimulacao.hidden = false;
    comentarioAvaliacaoSimulacao.focus();
}

function fecharPopupAvaliacao() {
    modalAvaliacaoSimulacao.hidden = true;
}

async function salvarAvaliacaoModal() {
    const selecionado = listaPrototipos[indicePrototipo];
    const idUsuario = Number(sessionStorage.ID_USUARIO);
    if (!selecionado || !selecionado.id || !Number.isInteger(idUsuario) || idUsuario <= 0) {
        erroModalAvaliacao.textContent = "Sessão ou simulação inválida.";
        erroModalAvaliacao.hidden = false;
        return;
    }

    const positiva = votoSelecionadoModal === "positiva" ? 1 : 0;
    const negativa = votoSelecionadoModal === "negativa" ? 1 : 0;
    const comentarios = comentarioAvaliacaoSimulacao.value.trim();

    if (!positiva && !negativa && !comentarios) {
        erroModalAvaliacao.textContent = "Selecione curtir, dislike ou digite uma avaliação.";
        erroModalAvaliacao.hidden = false;
        return;
    }

    btnSalvarAvaliacaoSimulacao.disabled = true;
    erroModalAvaliacao.hidden = true;

    try {
        const res = await fetch("/simularJogo/avaliacao", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                idUsuario,
                idSimulacao: Number(selecionado.id),
                positiva,
                negativa,
                comentarios
            })
        });
        const corpo = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(corpo.erro || "Não foi possível salvar a avaliação.");
        }
        avaliacaoAtual = corpo;
        atualizarResumoAvaliacao();
        fecharPopupAvaliacao();
    } catch (erro) {
        erroModalAvaliacao.textContent = erro.message || "Erro ao salvar avaliação.";
        erroModalAvaliacao.hidden = false;
    } finally {
        btnSalvarAvaliacaoSimulacao.disabled = false;
    }
}

async function excluirAvaliacaoModal() {
    const selecionado = listaPrototipos[indicePrototipo];
    const idUsuario = Number(sessionStorage.ID_USUARIO);
    if (!selecionado || !selecionado.id || !Number.isInteger(idUsuario) || idUsuario <= 0) return;

    btnExcluirAvaliacaoSimulacao.disabled = true;
    try {
        const res = await fetch(`/simularJogo/avaliacao/${encodeURIComponent(selecionado.id)}/${encodeURIComponent(idUsuario)}`, {
            method: "DELETE"
        });
        if (!res.ok && res.status !== 404) {
            const corpo = await res.json().catch(() => ({}));
            throw new Error(corpo.erro || "Não foi possível excluir a avaliação.");
        }
        avaliacaoAtual = null;
        atualizarResumoAvaliacao();
        fecharPopupAvaliacao();
    } catch (erro) {
        erroModalAvaliacao.textContent = erro.message || "Erro ao excluir avaliação.";
        erroModalAvaliacao.hidden = false;
    } finally {
        btnExcluirAvaliacaoSimulacao.disabled = false;
    }
}

function atualizarControlesPrototipo() {
    const selecionado = listaPrototipos[indicePrototipo];
    if (!selecionado) return;

    const dados = dadosDoPrototipo(selecionado);
    editPrecoInput.value = dados.preco !== null ? String(dados.preco) : "";
    editDataInput.value = formatarDataInput(dados.data);
    editTagInput.value = dados.tag;
    editGeneroInput.value = dados.genero;
    definirCamposEdicaoDesabilitados(false);
    definirStatusSalvar("", "");
    atualizarEstadoBusca(true);
    carregarAvaliacaoSimulacao();
}

async function salvarSimulacao() {
    const selecionado = listaPrototipos[indicePrototipo];
    if (!selecionado) return;

    const { preco, data, tag, genero } = obterValoresFormulario();
    const nome = dadosDoPrototipo(selecionado).nome;

    if (!Number.isFinite(preco) || preco < 0 || preco > 999999.99) {
        definirStatusSalvar("Informe um preço válido entre R$ 0,00 e R$ 999.999,99.", "erro");
        return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
        definirStatusSalvar("Informe uma data de lançamento válida.", "erro");
        return;
    }
    if (!genero || genero.length > 100) {
        definirStatusSalvar("Informe um gênero válido (até 100 caracteres).", "erro");
        return;
    }
    if (tag.length > 100) {
        definirStatusSalvar("A tag deve ter no máximo 100 caracteres.", "erro");
        return;
    }

    botaoSalvar.disabled = true;
    definirStatusSalvar("Salvando alterações...", "");

    try {
        const resposta = await fetch(`/simularJogo/atualizar/${encodeURIComponent(selecionado.id)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ nome, preco: Number(preco.toFixed(2)), data, tag, genero })
        });
        const corpo = await resposta.json().catch(() => ({}));
        if (!resposta.ok) {
            throw new Error(corpo.erro || "Não foi possível salvar a simulação.");
        }

        listaPrototipos[indicePrototipo] = {
            ...selecionado,
            preco: Number(preco.toFixed(2)),
            data,
            tag,
            genero
        };
        atualizarEstadoBusca(false);
        definirStatusSalvar("Simulação salva com sucesso.", "sucesso");
    } catch (erro) {
        definirStatusSalvar(erro.message || "Erro ao salvar alterações.", "erro");
    } finally {
        botaoSalvar.disabled = !listaPrototipos.length;
    }
}

function atualizarIndicadoresVisuais(preco, precoMedio, totalJogos, aprovacaoMedia) {
    if (totalJogos > 0 && precoMedio > 0) {
        const diffPct = ((preco - precoMedio) / precoMedio) * 100;
        comparacaoPrecoPrototipoEl.hidden = false;

        if (diffPct > 1) {
            comparacaoPrecoPrototipoEl.className = "indicador-diferenca-preco acima";
            comparacaoPrecoPrototipoEl.textContent = `▲ +${formatarNumero(diffPct)}% acima da média`;
        } else if (diffPct < -1) {
            comparacaoPrecoPrototipoEl.className = "indicador-diferenca-preco abaixo";
            comparacaoPrecoPrototipoEl.textContent = `▼ ${formatarNumero(diffPct)}% abaixo da média`;
        } else {
            comparacaoPrecoPrototipoEl.className = "indicador-diferenca-preco neutro";
            comparacaoPrecoPrototipoEl.textContent = "• Na média dos concorrentes";
        }
    } else {
        comparacaoPrecoPrototipoEl.hidden = true;
    }

    if (totalJogos > 0) {
        if (aprovacaoMedia >= 75) {
            mediaAprovacaoEl.className = "aprovacao-alta";
            mediaAprovacaoEl.textContent = `${formatarNumero(aprovacaoMedia)}%`;
        } else if (aprovacaoMedia >= 55) {
            mediaAprovacaoEl.className = "aprovacao-media";
            mediaAprovacaoEl.textContent = `${formatarNumero(aprovacaoMedia)}%`;
        } else {
            mediaAprovacaoEl.className = "aprovacao-baixa";
            mediaAprovacaoEl.textContent = `${formatarNumero(aprovacaoMedia)}%`;
        }
    } else {
        mediaAprovacaoEl.className = "";
        mediaAprovacaoEl.textContent = "—";
    }
}

async function renderizar() {
    const selecionado = listaPrototipos[indicePrototipo];
    if (!selecionado) return;

    const { preco, tag, genero } = obterValoresFormulario();
    if (!genero || !Number.isFinite(preco) || preco <= 0) {
        atualizarEstadoBusca(true);
        return;
    }

    const prototipo = dadosDoPrototipo(selecionado);
    const margem = Math.min(100, Math.max(0, Number(margemPrecoInput.value) || 0));
    const idAtual = ++requisicaoComparacaoId;

    botaoBuscar.disabled = true;
    mensagemPainel.hidden = false;
    mensagemPainel.textContent = "Buscando jogos no banco...";
    resultados.hidden = true;

    try {
        const params = new URLSearchParams({
            genero,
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
        document.getElementById("detalhesPrototipo").textContent = [genero, tag].filter(Boolean).join(" · ") || "Protótipo simulado";
        document.getElementById("precoPrototipo").textContent = formatarMoeda(preco);
        document.getElementById("precoMedio").textContent = totalJogos > 0 ? formatarMoeda(precoMedio) : "—";
        document.getElementById("tituloRecorte").textContent = `Jogos de ${genero}`;
        document.getElementById("contextoRecorte").textContent = `Mesmo gênero · até ${formatarNumero(margem)}% de diferença no preço`;
        qtdJogosEl.textContent = formatarNumero(totalJogos);
        atualizarIndicadoresVisuais(preco, precoMedio, totalJogos, aprovacaoMedia);
        renderizarTabela(dados.melhores, dados.piores, preco);
        await carregarAvaliacaoSimulacao();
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
            atualizarEstadoBusca(false);
        }
    }
}

async function inicializarPainelEspecifico() {
    prototipoSelect.disabled = true;
    definirCamposEdicaoDesabilitados(true);
    margemPrecoInput.disabled = true;
    botaoBuscar.disabled = true;
    resultados.hidden = true;
    definirEstadoSelect("Carregando simulações...");
    mensagemPainel.hidden = false;
    mensagemPainel.textContent = "Carregando suas simulações...";

    const { erro, itens } = await carregarPrototipos();
    listaPrototipos = itens;

    if (erro) {
        definirEstadoSelect(sessionStorage.ID_USUARIO ? "Erro ao carregar" : "Sessão não iniciada");
        mensagemPainel.textContent = erro;
        return;
    }

    if (!listaPrototipos.length) {
        preencherPrototipos();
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

[editPrecoInput, editDataInput, editTagInput, editGeneroInput].forEach((campo) => {
    campo.addEventListener("input", () => {
        definirStatusSalvar("", "");
        atualizarEstadoBusca(campo === editPrecoInput || campo === editGeneroInput);
    });
});

margemPrecoInput.addEventListener("input", () => {
    margemPrecoInput.value = Math.min(100, Math.max(0, Number(margemPrecoInput.value) || 0));
    mensagemPainel.hidden = true;
    mensagemPainel.textContent = "";
    resultados.hidden = true;
});

botaoSalvar.addEventListener("click", salvarSimulacao);
botaoBuscar.addEventListener("click", renderizar);

btnAvaliarSimulacao.addEventListener("click", abrirModalAvaliacao);
fecharModalAvaliacao.addEventListener("click", fecharPopupAvaliacao);
btnCancelarAvaliacaoSimulacao.addEventListener("click", fecharPopupAvaliacao);
btnSalvarAvaliacaoSimulacao.addEventListener("click", salvarAvaliacaoModal);
btnExcluirAvaliacaoSimulacao.addEventListener("click", excluirAvaliacaoModal);

btnCurtirSimulacao.addEventListener("click", () => {
    votoSelecionadoModal = votoSelecionadoModal === "positiva" ? null : "positiva";
    atualizarBotoesVotoModal();
});
btnDislikeSimulacao.addEventListener("click", () => {
    votoSelecionadoModal = votoSelecionadoModal === "negativa" ? null : "negativa";
    atualizarBotoesVotoModal();
});
comentarioAvaliacaoSimulacao.addEventListener("input", atualizarContadorComentario);
modalAvaliacaoSimulacao.addEventListener("click", (e) => {
    if (e.target === modalAvaliacaoSimulacao) fecharPopupAvaliacao();
});
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modalAvaliacaoSimulacao.hidden) {
        fecharPopupAvaliacao();
    }
});

inicializarPainelEspecifico();
