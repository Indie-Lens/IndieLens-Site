
let listaNumeros = ["1","2","3","4","5","6","7","8","9","0"];
let listaEspeciais = ["!","@","#","$","%","¨","&","*","(",")","_","-","=","+","{","[","´","`","]","}",`"`,"^","~","|",`\``,",","<",">",":",";","?","/","°","¹","²","³","£","¢","¬","§","ª","º"];

document.addEventListener("DOMContentLoaded", function () {
    ["nome_input", "email_input", "senha_input", "confirmacao_senha_input"].forEach(function (id) {
        const input = document.getElementById(id);
        if (!input) return;
        input.addEventListener("keydown", function (e) {
            if (e.key === "Enter") {
                e.preventDefault();
                cadastrar();
            }
        });
    });

    const senhaInput = document.getElementById("senha_input");
    if (senhaInput) {
        senhaInput.addEventListener("input", function () {
            const card = document.getElementById("card_requisitos_senha");
            if (!card || card.style.display === "none" || card.style.display === "") {
                return;
            }
            const faltantes = obterRequisitosFaltantesSenha(senhaInput.value);
            if (faltantes.length === 0) {
                esconderCardRequisitosSenha();
                document.getElementById("erro_senha").style.display = "none";
            } else {
                exibirCardRequisitosSenha(faltantes);
            }
        });
    }
});

function normalizarTipoCadastro(valor) {
    const chave = String(valor || "").trim().toUpperCase();
    if (chave === "STREAMER" || chave === "4" || chave === "1") return "STREAMER";
    if (chave === "LEAD" || chave === "3" || chave === "2") return "LEAD";
    return null;
}

function cadastrar(){
    let nome = nome_input.value.trim();
    let email = email_input.value.trim();
    let senha = senha_input.value;
    let senhaConfirmacao = confirmacao_senha_input.value;

    let radioSelecionado = document.querySelector('input[name="tipo_usuario"]:checked');
    let tipoUsuario = normalizarTipoCadastro(radioSelecionado && radioSelecionado.value);
    if (!tipoUsuario) {
        alert("Selecione um tipo de perfil (Streamer ou Lead Game) antes de continuar.");
        return;
    }

    //validações simples
    let nomeValido = nome.length >= 1 && nome.length <= 50;
    let senhasValidas = senha === senhaConfirmacao;

    esconderErros();

    // MOSTRA O ERRO DO NOME
    if(!nomeValido){
        exibirErro("nome");
    }

    let emailValido = validarEmail(email);

    // MOSTRA O ERRO DA SENHA
    let requisitosFaltantes = obterRequisitosFaltantesSenha(senha);
    let senhaValida = requisitosFaltantes.length === 0;
    if(!senhaValida){
        exibirErro("senha");
        exibirCardRequisitosSenha(requisitosFaltantes);
    }

    // MOSTRA O ERRO DE CONFIRMAÇÃO
    if(!senhasValidas){
        exibirErro("distintas");
    }

    if(nomeValido && emailValido && senhaValida && senhasValidas){
        sessionStorage.setItem("cadastro", JSON.stringify({
            nome,
            email,
            senha,
            tipoUsuario,
            perfil: tipoUsuario
        }));

        window.location.href = tipoUsuario === "STREAMER"
            ? "cadastro2-streamer.html"
            : "cadastro2-desenvolvedor.html";
    }
}

function validarNulo(input){
    if(input == null || input.length <= 0 || input == ""){
        return true;
    }

    return false;
}

function obterRequisitosFaltantesSenha(senha){
    const faltantes = [];
    const valor = typeof senha === "string" ? senha : "";

    let maiuscula = false, minuscula = false, especial = false, numero = false;

    for (let i = 0; i < valor.length; i++) {
        let char = valor[i];

        if (listaEspeciais.indexOf(char) != -1) {
            especial = true;
        }

        if (listaNumeros.indexOf(char) != -1) {
            numero = true;
        }

        if (char.toUpperCase() !== char.toLowerCase()) {
            if (char.toUpperCase() == char) {
                maiuscula = true;
            }

            if (char.toLowerCase() == char) {
                minuscula = true;
            }
        }
    }

    if (!maiuscula) faltantes.push("Pelo menos 1 letra maiúscula");
    if (!minuscula) faltantes.push("Pelo menos 1 letra minúscula");
    if (!numero) faltantes.push("Pelo menos 1 número");
    if (!especial) faltantes.push("Pelo menos 1 caractere especial (ex: !@#$%)");
    if (valor.length > 45) faltantes.push("A senha está muito longa");

    return faltantes;
}

function validarSenha(senha){
    return obterRequisitosFaltantesSenha(senha).length === 0;
}

function exibirCardRequisitosSenha(faltantes){
    const card = document.getElementById("card_requisitos_senha");
    const lista = document.getElementById("lista_requisitos_senha");
    if (!card || !lista) return;

    lista.innerHTML = "";
    faltantes.forEach(function (item) {
        const li = document.createElement("li");
        li.textContent = item;
        lista.appendChild(li);
    });

    card.style.display = "block";
}

function esconderCardRequisitosSenha(){
    const card = document.getElementById("card_requisitos_senha");
    const lista = document.getElementById("lista_requisitos_senha");
    if (lista) lista.innerHTML = "";
    if (card) card.style.display = "none";
}

function validarEmail(email){
    if(validarNulo(email) || email.length > 100 || /\s/.test(email)){
        exibirErro("email");
        return false;
    }

    let indiceArroba = email.indexOf("@");
    let pontoDepois = indiceArroba > 0 && email.indexOf(".", indiceArroba) > indiceArroba + 1;

    if (pontoDepois){
        return true;
    }

    exibirErro("email");
    return false;
}

function esconderErros(){
    document.getElementById("erro_nome").style.display = "none";
    document.getElementById("erro_email").style.display = "none";
    document.getElementById("erro_senha").style.display = "none";
    document.getElementById("erro_confirmacao").style.display = "none";
    esconderCardRequisitosSenha();
}

function exibirErro(campo){
    switch (campo) {
        case "email" : 
            document.getElementById("erro_email").style.display = "block";
            break;
        
        case "nome" : 
            document.getElementById("erro_nome").style.display = "block";
            break;

        case "senha" :
            document.getElementById("erro_senha").style.display = "block";
            document.querySelector("#erro_senha .mensagem-erro").innerText = "Senha inválida: veja o que falta abaixo";
            break;

        case "distintas" : 
            document.getElementById("erro_confirmacao").style.display = "block";
    }
}

