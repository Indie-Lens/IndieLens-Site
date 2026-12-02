var express = require("express");
var router = express.Router();

var usuarioController = require("../controllers/usuarioController");

/**
 * @openapi
 * /usuarios/cadastrarUsuario:
 *   post:
 *     tags:
 *       - Usuários
 *     summary: Cadastra um usuário
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CadastroUsuario'
 *     responses:
 *       '201':
 *         description: Usuário cadastrado.
 *       '400':
 *         description: Dados obrigatórios ausentes ou perfil inválido.
 *       '409':
 *         description: E-mail já cadastrado.
 *       '500':
 *         description: Erro ao cadastrar o usuário.
 */
router.post("/cadastrarUsuario",
    function(req,res){
        usuarioController.cadastrarUsuario(req,res);
    }
);

/**
 * @openapi
 * /usuarios/autenticar:
 *   post:
 *     tags:
 *       - Usuários
 *     summary: Autentica um usuário
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Credenciais'
 *     responses:
 *       '200':
 *         description: Login válido.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UsuarioAutenticado'
 *       '400':
 *         description: Email e senha são obrigatórios.
 *       '403':
 *         description: Email ou senha inválidos.
 *       '500':
 *         description: Erro ao realizar login.
 */
router.post("/autenticar",
    function(req,res){
        usuarioController.autenticar(req,res);
    }
);

router.get("/perfil/:idUsuario", function (req, res) {
    usuarioController.obterPerfil(req, res);
});

router.put("/perfil/:idUsuario", function (req, res) {
    usuarioController.atualizarPerfil(req, res);
});

router.put("/senha/:idUsuario", function (req, res) {
    usuarioController.atualizarSenha(req, res);
});

router.put("/configuracao/:idUsuario", function (req, res) {
    usuarioController.atualizarConfiguracao(req, res);
});

module.exports = router;