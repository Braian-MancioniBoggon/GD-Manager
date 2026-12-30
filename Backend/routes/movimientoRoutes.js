const express = require("express");
const auth = require("../middlewares/auth");
const requierePermiso = require("../middlewares/autorizacion");

const router = express.Router();

const {
  ingreso,
  ingresoMasivo,
  egreso,
  ajuste,
  obtenerMovimientos,
} = require("../controllers/movimientoController");

router.get("/", auth, requierePermiso("ver_historial"), obtenerMovimientos);

router.post("/ingreso", auth, requierePermiso("ingresar_papel"), ingreso);

router.post("/ingreso-masivo", auth, requierePermiso("ingresar_papel"), ingresoMasivo);

router.post("/egreso", auth, requierePermiso("retirar_papel"), egreso);

router.post("/ajuste", auth, requierePermiso("ajustar_stock"), ajuste);

module.exports = router;