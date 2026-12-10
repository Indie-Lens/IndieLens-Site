var express = require("express");
var router = express.Router();

var logController = require("../controllers/logController");

/**
 * @openapi
 * /logs/registrar:
 *   post:
 *     tags:
 *       - Logs e Sessões
 *     summary: Registra um evento de log do usuário autenticado
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LogUsuarioInput'
 *     responses:
 *       '201':
 *         description: Log registrado com sucesso.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/LogUsuario'
 *       '400':
 *         description: Parâmetros inválidos ou descrição ausente.
 *       '404':
 *         description: Usuário não encontrado.
 *       '500':
 *         description: Erro ao registrar log.
 */
router.post("/registrar", function (req, res) {
    logController.registrarLog(req, res);
});

/**
 * @openapi
 * /logs/sessao/iniciar:
 *   post:
 *     tags:
 *       - Logs e Sessões
 *     summary: Inicia uma nova sessão para o usuário (encerrando sessões anteriores abertas)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [idUsuario]
 *             properties:
 *               idUsuario:
 *                 type: integer
 *                 example: 12
 *     responses:
 *       '201':
 *         description: Sessão iniciada.
 *       '400':
 *         description: idUsuario inválido.
 *       '404':
 *         description: Usuário não encontrado.
 */
router.post("/sessao/iniciar", function (req, res) {
    logController.iniciarSessao(req, res);
});

/**
 * @openapi
 * /logs/sessao/encerrar:
 *   post:
 *     tags:
 *       - Logs e Sessões
 *     summary: Encerra a sessão ativa do usuário
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [idUsuario]
 *             properties:
 *               idUsuario:
 *                 type: integer
 *                 example: 12
 *               idSessao:
 *                 type: integer
 *                 nullable: true
 *                 example: 45
 *     responses:
 *       '200':
 *         description: Sessão encerrada.
 *       '400':
 *         description: idUsuario inválido.
 */
router.post("/sessao/encerrar", function (req, res) {
    logController.encerrarSessao(req, res);
});

/**
 * @openapi
 * /logs/usuario/{idUsuario}:
 *   get:
 *     tags:
 *       - Logs e Sessões
 *     summary: Lista os eventos de log de um usuário
 *     parameters:
 *       - in: path
 *         name: idUsuario
 *         required: true
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limite
 *         required: false
 *         schema:
 *           type: integer
 *           default: 100
 *     responses:
 *       '200':
 *         description: Lista de logs do usuário.
 */
router.get("/usuario/:idUsuario", function (req, res) {
    logController.listarPorUsuario(req, res);
});

/**
 * @openapi
 * /logs/sessoes/{idUsuario}:
 *   get:
 *     tags:
 *       - Logs e Sessões
 *     summary: Lista as sessões registradas de um usuário
 *     parameters:
 *       - in: path
 *         name: idUsuario
 *         required: true
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limite
 *         required: false
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       '200':
 *         description: Lista de sessões do usuário.
 */
router.get("/sessoes/:idUsuario", function (req, res) {
    logController.listarSessoesPorUsuario(req, res);
});

module.exports = router;
