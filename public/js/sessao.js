// sessão
function validarSessao() {
    var id = sessionStorage.ID_USUARIO;
    var email = sessionStorage.EMAIL_USUARIO;
    var nome = sessionStorage.NOME_USUARIO;

    var b_usuario = document.getElementById("b_usuario");

    if (id != null && email != null && nome != null) {
        if (b_usuario) {
            b_usuario.innerHTML = nome;
        }
    } else {
        window.location = "/login.html";
    }
}

function limparSessao() {
    var idUsuario = Number.parseInt(sessionStorage.getItem("ID_USUARIO") || "", 10);
    var idSessao = Number.parseInt(sessionStorage.getItem("ID_SESSAO") || "", 10);
    if (typeof window.encerrarSessaoUsuario === "function") {
        window.encerrarSessaoUsuario();
    } else if (Number.isInteger(idUsuario) && idUsuario > 0 && typeof fetch === "function") {
        fetch("/logs/sessao/encerrar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                idUsuario: idUsuario,
                idSessao: Number.isInteger(idSessao) && idSessao > 0 ? idSessao : null
            }),
            keepalive: true
        }).catch(function () {});
    }
    sessionStorage.clear();
    window.location = "/login.html";
}

// carregamento (loading)
function aguardar() {
    var divAguardar = document.getElementById("div_aguardar");
    divAguardar.style.display = "flex";
}

function finalizarAguardar(texto) {
    var divAguardar = document.getElementById("div_aguardar");
    divAguardar.style.display = "none";

    var divErrosLogin = document.getElementById("div_erros_login");
    if (texto) {
        divErrosLogin.style.display = "flex";
        divErrosLogin.innerHTML = texto;
    }
}

