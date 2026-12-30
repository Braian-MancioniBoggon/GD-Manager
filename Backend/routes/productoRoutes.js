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

const router = express.Router();

router.use(auth);

router.get("/", requierePermiso(...LECTURA_STOCK), obtenerProductos);

router.get("/:id", requierePermiso(...LECTURA_STOCK), obtenerProductoPorId);

router.post("/", requierePermiso("crear_producto"), crearProducto);

router.put("/:id/desactivar", requierePermiso("desactivar_producto"), desactivarProducto);

router.put("/:id", requierePermiso("editar_producto"), actualizarProducto);

router.put("/tipo/:tipo/estado", requierePermiso("desactivar_producto"), cambiarEstadoTipo);

module.exports = router;