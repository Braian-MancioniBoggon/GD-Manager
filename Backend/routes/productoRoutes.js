const express = require("express");

const {
  crearProducto,
  obtenerProductos,
  obtenerProductoPorId,
  desactivarProducto,
  actualizarProducto,
  cambiarEstadoTipo,
} = require("../controllers/productoController");

const auth = require("../middlewares/auth");
const requierePermiso = require("../middlewares/autorizacion");
const { LECTURA_STOCK } = require("../middlewares/autorizacion");

const { enTransaccion } =
  require("../utils/transacciones");

const router = express.Router();

router.use(auth);

router.get("/", requierePermiso(...LECTURA_STOCK), obtenerProductos);

router.get("/:id", requierePermiso(...LECTURA_STOCK), obtenerProductoPorId);

router.post("/", requierePermiso("crear_producto"), enTransaccion(crearProducto));

router.put("/:id/desactivar", requierePermiso("desactivar_producto"), enTransaccion(desactivarProducto));

router.put("/:id", requierePermiso("editar_producto"), enTransaccion(actualizarProducto));

router.put("/tipo/:tipo/estado", requierePermiso("desactivar_producto"), enTransaccion(cambiarEstadoTipo));

module.exports = router;