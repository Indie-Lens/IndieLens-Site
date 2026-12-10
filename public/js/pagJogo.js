const API_BASE_PAG_JOGO = window.location.protocol === "file:" ? "http://localhost:3333" : "";
const IMAGEM_FALLBACK_PAG_JOGO = "./assets/imgs/Logo.jpeg";

const btnSobre = document.getElementById("btn-sobre");
const btnReviews = document.getElementById("btn-reviews");
const conteudoSobre = document.getElementById("conteudo-sobre");
const conteudoReviews = document.getElementById("conteudo-reviews");

function mostrarAba(abaEscolhida) {
    if (!conteudoSobre || !conteudoReviews || !btnSobre || !btnReviews) return;
    conteudoSobre.style.display = "none";
    conteudoReviews.style.display = "none";
    btnSobre.classList.remove("active");
    btnReviews.classList.remove("active");

    if (abaEscolhida === "sobre") {
        conteudoSobre.style.display = "flex";
        btnSobre.classList.add("active");
    } else if (abaEscolhida === "reviews") {
        conteudoReviews.style.display = "flex";
        btnReviews.classList.add("active");
    }
}

if (btnSobre) btnSobre.addEventListener("click", () => mostrarAba("sobre"));
if (btnReviews) btnReviews.addEventListener("click", () => mostrarAba("reviews"));

function formatarMilharPagJogo(valor) {
    const n = Number(valor);
    if (!Number.isFinite(n)) return "—";
    return n.toLocaleString("pt-BR");
}

function formatarPrecoPagJogo(preco, descontoPct) {
    const n = Number(preco);
    if (!Number.isFinite(n) || n <= 0) return "Gratuito";
    if (Number(descontoPct) > 0) {
        const comDesconto = n * (1 - Number(descontoPct) / 100);
        return `U$ ${comDesconto.toFixed(2).replace(".", ",")} (-${descontoPct}%)`;
    }
    return `U$ ${n.toFixed(2).replace(".", ",")}`;
}

function limparItemTextoPagJogo(texto) {
    return String(texto == null ? "" : texto).replace(/[\[\]'"]/g, "").trim();
}

function formatarListaVirgulaPagJogo(texto) {
    if (!texto) return "";
    return String(texto)
        .replace(/^[\s\[\]]+|[\s\[\]]+$/g, "")
        .split(",")
        .map(limparItemTextoPagJogo)
        .filter(Boolean)
        .join(", ");
}

function resolverImagemPagJogo(url) {
    if (typeof url !== "string" || url.trim() === "") return IMAGEM_FALLBACK_PAG_JOGO;
    const limpa = url.trim();
    const lower = limpa.toLowerCase();
    if (lower.startsWith("javascript:") || lower.startsWith("data:")) return IMAGEM_FALLBACK_PAG_JOGO;
    return limpa;
}

function preencherPaginaJogo(j) {
    document.title = `${j.nome || "Jogo"} | IndieLens`;

    const imgEl = document.getElementById("img-jogo");
    if (imgEl) {
        imgEl.src = resolverImagemPagJogo(j.imagem);
        imgEl.alt = j.nome || "Capa do jogo";
        imgEl.onerror = function () {
            this.onerror = null;
            this.src = IMAGEM_FALLBACK_PAG_JOGO;
        };
    }

    const setText = (id, texto) => {
        const el = document.getElementById(id);
        if (el) el.textContent = texto;
    };

    setText("banner-titulo", (j.nome || "Jogo").toUpperCase());
    setText("banner-desc", j.descricao || "Sem descrição disponível.");

    const taxa = Number(j.taxaAprovacao);
    setText(
        "banner-aprovacao",
        Number.isFinite(taxa) ? `${taxa}% DE APROVAÇÃO ENTRE OS JOGADORES` : ""
    );
    setText("banner-preco", formatarPrecoPagJogo(j.preco, j.descontoPct));
    setText("banner-loja", "Disponível para comprar em: Steam");

    setText("info-titulo", j.nome || "—");
    setText("info-genero", formatarListaVirgulaPagJogo(j.genero) || "—");
    setText("info-genero-card", formatarListaVirgulaPagJogo(j.genero) || "—");
    setText("info-dev", j.desenvolvedor || "—");
    setText("info-lancamento", j.dataLancamento || "—");
    setText("info-conquistas", (j.qtdConquistas === null || j.qtdConquistas === undefined) ? "—" : String(j.qtdConquistas));
    setText("info-tags", formatarListaVirgulaPagJogo(j.tags) || "—");
    setText("info-classif", j.classificacaoIndicativa || "—");

    const site = document.getElementById("info-site");
    if (site) {
        if (j.siteOficial) {
            const href = /^https?:\/\//i.test(j.siteOficial) ? j.siteOficial : `https://${j.siteOficial}`;
            site.textContent = j.siteOficial.replace(/^https?:\/\//i, "");
            site.href = href;
        } else {
            site.textContent = "—";
            site.removeAttribute("href");
        }
    }

    const idiomasLista = document.getElementById("info-idiomas-lista");
    if (idiomasLista) {
        idiomasLista.replaceChildren();
        const idiomasRaw = Array.isArray(j.idiomas)
            ? j.idiomas
            : String(j.idiomas || "").split(",");
        const idiomas = idiomasRaw.map(limparItemTextoPagJogo).filter(Boolean);
        if (idiomas.length === 0) {
            const p = document.createElement("p");
            p.textContent = "—";
            idiomasLista.appendChild(p);
        } else {
            idiomas.forEach((idioma) => {
                const p = document.createElement("p");
                p.textContent = idioma;
                idiomasLista.appendChild(p);
            });
        }
    }

    setText(
        "rev-pos",
        (j.avaliacoesPositivas === null || j.avaliacoesPositivas === undefined) ? "—" : formatarMilharPagJogo(j.avaliacoesPositivas)
    );
    setText(
        "rev-neg",
        (j.avaliacoesNegativas === null || j.avaliacoesNegativas === undefined) ? "—" : formatarMilharPagJogo(j.avaliacoesNegativas)
    );
    setText("rev-rank", j.rank ? `#${j.rank}` : "—");

    const totalReviews = (Number(j.avaliacoesPositivas) || 0) + (Number(j.avaliacoesNegativas) || 0);
    const reviewsLista = document.getElementById("reviews-lista");
    const reviewsTitulo = document.getElementById("reviews-titulo");
    if (reviewsLista && reviewsTitulo) {
        reviewsLista.replaceChildren();
        const card = document.createElement("div");
        card.className = "review-card";
        const p = document.createElement("p");
        if (totalReviews > 0) {
            reviewsTitulo.style.display = "block";
            p.textContent = `Este jogo possui ${formatarMilharPagJogo(totalReviews)} avaliações registradas na Steam (${j.avaliacaoTexto || "sem classificação"}).`;
        } else {
            reviewsTitulo.style.display = "none";
            p.textContent = "Nenhuma avaliação registrada na base para este jogo.";
        }
        card.appendChild(p);
        reviewsLista.appendChild(card);
    }

    const btnLista = document.getElementById("btn-lista-interesse");
    if (btnLista && j.idJogo) {
        btnLista.onclick = () => {
            const autenticado = Boolean(sessionStorage.getItem("ID_USUARIO") || sessionStorage.getItem("ID_STREAMER"));
            if (autenticado) {
                window.location.href = `Dashboard/Streamer/pagJogo.html?id=${encodeURIComponent(j.idJogo)}`;
            } else {
                window.location.href = "login.html";
            }
        };
    }
}

async function iniciarPagJogoPublica() {
    const params = new URLSearchParams(window.location.search);
    let idJogo = params.get("id") || params.get("idJogo") || params.get("id_jogo");

    if (!idJogo) {
        const nomeJogo = params.get("jogo");
        if (nomeJogo) {
            try {
                const resBusca = await fetch(`${API_BASE_PAG_JOGO}/jogos/buscar-nome?termo=${encodeURIComponent(nomeJogo)}&limit=1`);
                if (resBusca.ok) {
                    const dadosBusca = await resBusca.json();
                    const primeiro = Array.isArray(dadosBusca?.jogos) ? dadosBusca.jogos[0] : null;
                    if (primeiro && primeiro.idJogo) {
                        idJogo = String(primeiro.idJogo);
                    }
                }
            } catch (erro) {
                console.error("Erro ao resolver jogo por nome:", erro);
            }
        }
    }

    if (!idJogo) {
        const tituloEl = document.getElementById("banner-titulo");
        if (tituloEl) tituloEl.textContent = "JOGO NÃO INFORMADO";
        return;
    }

    try {
        const res = await fetch(`${API_BASE_PAG_JOGO}/jogos/${encodeURIComponent(idJogo)}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const jogo = await res.json();
        preencherPaginaJogo(jogo);
    } catch (erro) {
        console.error("Erro ao carregar jogo:", erro);
        const tituloEl = document.getElementById("banner-titulo");
        if (tituloEl) tituloEl.textContent = "JOGO NÃO ENCONTRADO";
    }
}

function obterDestinoDashboardPagJogo() {
    try {
        const idUsuario = String(sessionStorage.getItem("ID_USUARIO") || "").trim();
        if (!idUsuario) return null;

        const perfil = String(sessionStorage.getItem("PERFIL_USUARIO") || "")
            .trim()
            .toUpperCase();

        if (perfil === "LEAD" || perfil === "2" || perfil === "3") {
            return "Dashboard/LeadGame/dashPrincipalLead.html";
        }
        return "Dashboard/Streamer/DashboardGeral.html";
    } catch (erro) {
        return null;
    }
}

function atualizarBotaoAuthPagJogo() {
    const btnAuth = document.getElementById("btnAuthNav") || document.querySelector(".nav-btnLogin .btn-entrar");
    if (!btnAuth) return;

    const destinoDashboard = obterDestinoDashboardPagJogo();
    const textoSpan = btnAuth.querySelector("span");

    if (destinoDashboard) {
        btnAuth.href = destinoDashboard;
        if (textoSpan) textoSpan.textContent = "Conta";
    } else {
        btnAuth.href = "login.html";
        if (textoSpan) textoSpan.textContent = "Entrar";
    }
}

window.addEventListener("pageshow", atualizarBotaoAuthPagJogo);
atualizarBotaoAuthPagJogo();
iniciarPagJogoPublica();
