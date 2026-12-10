// Camada de acesso à API de lives + funções de formatação compartilhadas
// pelas telas: CadastrarLive, selecionarLive e dashboardLive.

const LivesAPI = (function () {

    function idStreamer() {
        return sessionStorage.ID_STREAMER || sessionStorage.ID_USUARIO;
    }

    function idUsuario() {
        return sessionStorage.ID_USUARIO || null;
    }

    async function requisitar(url, opcoes) {
        const resposta = await fetch(url, opcoes);
        let corpo = null;
        try { corpo = await resposta.json(); } catch (e) { /* resposta sem JSON */ }

        if (!resposta.ok) {
            const mensagem = (corpo && (corpo.mensagem || corpo.erro)) || "Erro ao comunicar com o servidor.";
            throw new Error(mensagem);
        }
        return corpo;
    }

    function exigirIdentificacao() {
        const idStr = sessionStorage.ID_STREAMER;
        const idUsr = idUsuario();
        if (!idStr && !idUsr) throw new Error("Sessão expirada. Faça login novamente.");
        return {
            idStreamer: idStr ? Number(idStr) : null,
            idUsuario: idUsr ? Number(idUsr) : null
        };
    }

    function montarQueryIdentificacao() {
        const { idStreamer: idStr, idUsuario: idUsr } = exigirIdentificacao();
        const params = new URLSearchParams();
        if (idStr) params.set("streamerId", String(idStr));
        if (idUsr) params.set("idUsuario", String(idUsr));
        return params.toString();
    }

    // GET /lives?streamerId=&idUsuario=
    function listar() {
        return requisitar(`/lives?${montarQueryIdentificacao()}`);
    }

    // GET /lives/:id?streamerId=&idUsuario=
    function buscarPorId(idLive) {
        return requisitar(`/lives/${encodeURIComponent(idLive)}?${montarQueryIdentificacao()}`);
    }

    // POST /lives
    async function cadastrar(dados) {
        const { idStreamer: idStr, idUsuario: idUsr } = exigirIdentificacao();
        const payload = Object.assign({}, dados);
        if (idStr) payload.idStreamer = idStr;
        if (idUsr) payload.idUsuario = idUsr;

        const resposta = await requisitar("/lives", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        if (resposta && resposta.idStreamer) {
            sessionStorage.ID_STREAMER = String(resposta.idStreamer);
        }
        return resposta;
    }

    // PUT /lives/:id
    async function atualizar(idLive, dados) {
        const { idStreamer: idStr, idUsuario: idUsr } = exigirIdentificacao();
        const payload = Object.assign({}, dados);
        if (idStr) payload.idStreamer = idStr;
        if (idUsr) payload.idUsuario = idUsr;

        return requisitar(`/lives/${encodeURIComponent(idLive)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
    }

    // DELETE /lives/:id?streamerId=&idUsuario=
    function excluir(idLive) {
        return requisitar(`/lives/${encodeURIComponent(idLive)}?${montarQueryIdentificacao()}`, {
            method: "DELETE"
        });
    }

    return { idStreamer, listar, buscarPorId, cadastrar, atualizar, excluir };
})();


// ---------- formatação ----------

const LivesFmt = (function () {

    const IMAGENS_JOGOS = {
        "hades": "Hades.jpg",
        "stardew valley": "StardewValleyBanner.png",
        "hollow knight": "Hollow.jpg",
        "cuphead": "Cuphead.jpg",
        "dave the diver": "DaveTheDiver.jpg",
        "celeste": "celeste-e1534205369647.jpg"
    };

    const NOTAS_TEXTO = ["", "Fraca", "Abaixo do esperado", "Regular", "Boa", "Excelente"];

    const CHAT = {
        alto: { texto: "Alto", classe: "verde" },
        medio: { texto: "Médio", classe: "" },
        baixo: { texto: "Baixo", classe: "" }
    };

    // Escapa texto digitado pelo usuário antes de colocar em innerHTML
    function esc(valor) {
        return String(valor == null ? "" : valor)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    // "2026-08-12" -> "12/08/2026"  (completa=false -> "12/08")
    function data(iso, completa = true) {
        if (!iso) return "";
        const [a, m, d] = iso.split("-");
        return completa ? `${d}/${m}/${a}` : `${d}/${m}`;
    }

    // "20:15:00" -> "20:15"
    function hora(h) {
        return h ? h.slice(0, 5) : "";
    }

    // "0h 30min" -> "30min"
    function duracao(d) {
        return d ? d.replace(/^0h\s*/, "") : "";
    }

    function numero(n) {
        return Number(n || 0).toLocaleString("pt-BR");
    }

    function imagemJogo(nome) {
        const arquivo = IMAGENS_JOGOS[String(nome || "").trim().toLowerCase()];
        return "../../assets/imgs/" + (arquivo || "Logo.jpeg");
    }

    function estrelas(nota) {
        const n = Math.max(0, Math.min(5, Number(nota) || 0));
        return "★".repeat(n) + "☆".repeat(5 - n);
    }

    function notaTexto(nota) {
        return NOTAS_TEXTO[Number(nota)] || "";
    }

    function chat(valor) {
        return CHAT[valor] || { texto: valor ? valor : "—", classe: "" };
    }

    return { esc, data, hora, duracao, numero, imagemJogo, estrelas, notaTexto, chat };
})();
