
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
    let senhaValida = validarSenha(senha);
    if(!senhaValida){
        exibirErro("senha");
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

function validarSenha(senha){
    if(validarNulo(senha) || senha.length > 45){return false;}

    let maiuscula = false, minuscula = false, especial = false, numero = false;

    //percorre cada letra da senha
    for (let i = 0; i < senha.length; i++) {
        let char = senha[i];

        //tem algum dos especiais?
        if (listaEspeciais.indexOf(char) != -1) {
            especial = true;
        }

        //tem numero?
        if(listaNumeros.indexOf(char) != -1){
            numero = true;
        }

        //verifica igualdade em letras
        if (char.toUpperCase() !== char.toLowerCase()) {
            if(char.toUpperCase() == char){
                maiuscula = true;
            }

            if(char.toLowerCase() == char){
                minuscula = true;
            }
        }

        if(maiuscula && minuscula && especial && numero){
            return true;
        }
    }

    return false;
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
            document.querySelector("#erro_senha .mensagem-erro").innerText = "Use maiúscula, minúscula, número e símbolo (máx. 45)";
            break;

        case "distintas" : 
            document.getElementById("erro_confirmacao").style.display = "block";
    }
}

