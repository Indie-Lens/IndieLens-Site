(function inicializarLogUsuario() {
    if (window.__indieLensLogInitialized) {
        return;
    }
    window.__indieLensLogInitialized = true;

    var SELETOR_INTERATIVO = [
        "button",
        "a[href]",
        "input[type='button']",
        "input[type='submit']",
        "input[type='reset']",
        "[role='button']",
        "[role='link']",
        "[data-action]",
        "[data-log-evento]",
        "[onclick]"
    ].join(", ");

    function obterContextoSessao() {
        try {
            var idUsuario = Number.parseInt(sessionStorage.getItem("ID_USUARIO") || "", 10);
            if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
                return null;
            }
            var idSessao = Number.parseInt(sessionStorage.getItem("ID_SESSAO") || "", 10);
            return {
                idUsuario: idUsuario,
                idSessao: Number.isInteger(idSessao) && idSessao > 0 ? idSessao : null
            };
        } catch (erro) {
            return null;
        }
    }

    function limparTexto(valor) {
        return String(valor || "").replace(/\s+/g, " ").trim();
    }

    function truncar(valor, maxLen) {
        var texto = limparTexto(valor);
        if (texto.length <= maxLen) return texto;
        return texto.slice(0, Math.max(0, maxLen - 3)).trim() + "...";
    }

    function nomeArquivo(pathname) {
        var limpo = String(pathname || "").split("?")[0].split("#")[0];
        var partes = limpo.split("/").filter(Boolean);
        if (partes.length === 0) return "index";
        return partes[partes.length - 1].replace(/\.html$/i, "") || "index";
    }

    function obterTelaAtual() {
        var titulo = limparTexto((document.title || "").split("|")[0]);
        var arquivo = nomeArquivo(window.location.pathname);
        if (titulo && arquivo && titulo.toLowerCase() !== arquivo.toLowerCase()) {
            return titulo + " (" + arquivo + ")";
        }
        return titulo || arquivo;
    }

    function extrairRotuloElemento(el) {
        var explicito = limparTexto(el.getAttribute("data-log-label"));
        if (explicito) return truncar(explicito, 70);

        var aria = limparTexto(el.getAttribute("aria-label") || el.getAttribute("title"));
        if (aria) return truncar(aria, 70);

        if (el.tagName === "INPUT") {
            var val = limparTexto(el.value || el.name || el.id);
            if (val) return truncar(val, 70);
        }

        var textoCompleto = limparTexto(el.innerText || el.textContent);
        if (textoCompleto.length > 60) {
            var tituloInterno = el.querySelector("h1, h2, h3, h4, strong, .nome-jogo, .titulo, span");
            var textoTitulo = tituloInterno ? limparTexto(tituloInterno.textContent) : "";
            if (textoTitulo) return truncar(textoTitulo, 70);
        }
        if (textoCompleto) return truncar(textoCompleto, 70);

        var onclickAttr = limparTexto(el.getAttribute("onclick"));
        if (el.id) return truncar(el.id, 70);
        if (onclickAttr) return truncar(onclickAttr.split("(")[0], 70);

        return el.tagName ? el.tagName.toLowerCase() : "elemento";
    }

    function ehLinkSair(el, rotulo) {
        if (el.hasAttribute("data-logout")) return true;
        var href = limparTexto(el.getAttribute("href"));
        if (href && /index\.html$/i.test(href) && (el.classList.contains("opcao") || /^sair$/i.test(rotulo))) {
            return true;
        }
        return false;
    }

    function extrairDestinoNavegacao(el) {
        if (el.tagName === "A") {
            var href = limparTexto(el.getAttribute("href"));
            if (!href || href === "#" || /^javascript:/i.test(href)) {
                return null;
            }
            try {
                var url = new URL(href, window.location.href);
                if (url.origin !== window.location.origin) {
                    return url.hostname;
                }
                return nomeArquivo(url.pathname);
            } catch (erro) {
                return nomeArquivo(href);
            }
        }

        var onclick = limparTexto(el.getAttribute("onclick"));
        var matchLoc = onclick.match(/location(?:\.href)?\s*=\s*['"]([^'"]+)['"]/i);
        if (matchLoc && matchLoc[1]) {
            return nomeArquivo(matchLoc[1]);
        }

        if (el.classList && el.classList.contains("btn-perfil")) {
            return "Perfil";
        }

        return null;
    }

    function enviarPost(url, payload, sincronizarSessao) {
        var corpo = JSON.stringify(payload);

        if (typeof fetch === "function") {
            try {
                fetch(url, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: corpo,
                    keepalive: true
                })
                    .then(function (res) {
                        if (!sincronizarSessao || !res || !res.ok) return null;
                        return res.json();
                    })
                    .then(function (data) {
                        if (
                            sincronizarSessao &&
                            data &&
                            data.idSessao &&
                            sessionStorage.getItem("ID_USUARIO")
                        ) {
                            sessionStorage.setItem("ID_SESSAO", String(data.idSessao));
                        }
                    })
                    .catch(function () {});
                return;
            } catch (erro) {
                // Fallback para sendBeacon abaixo
            }
        }

        if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
            try {
                var blob = new Blob([corpo], { type: "application/json" });
                navigator.sendBeacon(url, blob);
            } catch (erroBeacon) {
                // Ignora erro de envio em fallback
            }
        }
    }

    function registrarLogUsuario(tipoEvento, descricaoEvento, contextoOpcional) {
        var ctx = contextoOpcional || obterContextoSessao();
        if (!ctx) return;

        var descricao = truncar(descricaoEvento, 200);
        if (!descricao) return;

        var tipo = truncar(tipoEvento || "CLIQUE", 50) || "CLIQUE";

        enviarPost(
            "/logs/registrar",
            {
                idUsuario: ctx.idUsuario,
                idSessao: ctx.idSessao,
                tipoEvento: tipo,
                descricaoEvento: descricao
            },
            !ctx.idSessao && tipo !== "SESSAO"
        );
    }

    function encerrarSessaoUsuario(contextoOpcional) {
        var ctx = contextoOpcional || obterContextoSessao();
        if (!ctx) return;

        enviarPost(
            "/logs/sessao/encerrar",
            {
                idUsuario: ctx.idUsuario,
                idSessao: ctx.idSessao
            },
            false
        );
    }

    function aoClicarDocumento(evento) {
        var alvo = evento.target;
        if (!alvo || typeof alvo.closest !== "function") return;

        var elemento = alvo.closest(SELETOR_INTERATIVO);
        if (!elemento) return;

        if (elemento.disabled || elemento.getAttribute("aria-disabled") === "true") {
            return;
        }

        var ctx = obterContextoSessao();
        if (!ctx) return;

        var telaAtual = obterTelaAtual();
        var descExplicita = limparTexto(elemento.getAttribute("data-log-descricao"));
        var rotulo = extrairRotuloElemento(elemento);
        var tipoCustom = limparTexto(elemento.getAttribute("data-log-tipo"));

        if (ehLinkSair(elemento, rotulo)) {
            registrarLogUsuario(
                "SESSAO",
                descExplicita || ('Usuário clicou em "' + rotulo + '" para encerrar sessão na tela ' + telaAtual),
                ctx
            );
            encerrarSessaoUsuario(ctx);
            return;
        }

        if (descExplicita) {
            registrarLogUsuario(tipoCustom || "CLIQUE", descExplicita, ctx);
            return;
        }

        var destino = extrairDestinoNavegacao(elemento);
        if (destino) {
            registrarLogUsuario(
                tipoCustom || "NAVEGACAO",
                'Usuário clicou em "' + rotulo + '" para ir para ' + destino + " (tela: " + telaAtual + ")",
                ctx
            );
            return;
        }

        registrarLogUsuario(
            tipoCustom || "CLIQUE",
            'Usuário clicou no botão "' + rotulo + '" na tela ' + telaAtual,
            ctx
        );
    }

    document.addEventListener("click", aoClicarDocumento, true);

    window.registrarLogUsuario = registrarLogUsuario;
    window.encerrarSessaoUsuario = encerrarSessaoUsuario;
})();
