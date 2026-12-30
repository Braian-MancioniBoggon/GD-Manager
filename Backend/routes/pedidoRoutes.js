const express = require("express");

const auth = require("../middlewares/auth");
const requierePermiso = require("../middlewares/autorizacion");
const { LECTURA_STOCK } = require("../middlewares/autorizacion");

const { enTransaccion } = require("../utils/transacciones");

const {
  obtenerPedidos,
  crearPedido,
  editarPedido,
  cancelarPedido,
  recibirPedido,
} = require("../controllers/pedidoController");

const router = express.Router();

router.use(auth);

router.get("/", requierePermiso(...LECTURA_STOCK), obtenerPedidos);

// Recibir un pedido ingresa papel: quien los gestiona necesita ese permiso.
router.use(requierePermiso("ingresar_papel"));

router.post("/", crearPedido);

router.put("/:id", editarPedido);

router.post("/:id/cancelar", cancelarPedido);

router.post("/:id/recibir", enTransaccion(recibirPedido));

module.exports = router;
