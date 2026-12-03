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

    form.addEventListener("submit", async function (e) {
        e.preventDefault();
        limparFeedback(feedbackEl);

        const nickname = document.getElementById("nickname").value.trim();
        const nomeTwitch = document.getElementById("nome_twitch").value.trim();
        const urlCanal = document.getElementById("url_canal").value.trim();

        if (!nickname || !nomeTwitch || !urlCanal) {
            exibirFeedback(feedbackEl, "Preencha todos os campos obrigatórios para continuar.", "erro");
            return;
        }

        if (nickname.length > 50 || nomeTwitch.length > 50) {
            exibirFeedback(feedbackEl, "Nickname e nome da Twitch devem ter no máximo 50 caracteres.", "erro");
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
                    nicknameServer: nickname,
                    nomeTwitchServer: nomeTwitch,
                    urlCanalServer: urlCanal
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
