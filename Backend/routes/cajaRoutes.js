const express = require("express");

const auth =
  require("../middlewares/auth");

const requierePermiso =
  require("../middlewares/autorizacion");

const {
  obtenerCajaActual,
  obtenerCajas,
  obtenerCajaPorId,
  crearCaja,

  actualizarIngresoManual,
  agregarIngreso,
  actualizarContable,
  actualizarIngreso,
  eliminarIngreso,

  agregarEgreso,
  actualizarEgreso,
  eliminarEgreso,
  agregarGastoBanco,
  actualizarGastoBanco,
  eliminarGastoBanco,
  agregarCheque,
  actualizarCheque,
  eliminarCheque,

  actualizarCajaFuerte,

  cerrarCaja,
} =
  require("../controllers/cajaController");

const {
  obtenerMovimientosCaja,
} =
  require("../controllers/movimientoCajaController");

const { enTransaccion } =
  require("../utils/transacciones");

const router =
  express.Router();

// ========================================
// CONSULTAS
// ========================================

router.get(
  "/actual",
  auth,
  requierePermiso("ver_caja"),
  obtenerCajaActual
);

router.get(
  "/",
  auth,
  requierePermiso("ver_caja"),
  obtenerCajas
);

// ========================================
// HISTORIAL DE UNA CAJA
// ========================================

router.get(
  "/:cajaId/historial",
  auth,
  requierePermiso("ver_caja"),
  obtenerMovimientosCaja
);

// ========================================
// CAJA POR ID
// ========================================

router.get(
  "/:id",
  auth,
  requierePermiso("ver_caja"),
  obtenerCajaPorId
);

// ========================================
// CREAR CAJA
// ========================================

router.post(
  "/",
  auth,
  requierePermiso("crear_caja"),
  enTransaccion(crearCaja)
);

// ========================================
// INGRESO MANUAL
// ========================================

router.put(
  "/:id/ingreso-manual",
  auth,
  requierePermiso("editar_caja"),
  enTransaccion(actualizarIngresoManual)
);

// ========================================
// INGRESOS
// ========================================

router.post(
  "/:id/ingresos",
  auth,
  requierePermiso("editar_caja"),
  enTransaccion(agregarIngreso)
);

router.put(
  "/:id/ingresos/:ingresoId",
  auth,
  requierePermiso("editar_caja"),
  enTransaccion(actualizarIngreso)
);

router.delete(
  "/:id/ingresos/:ingresoId",
  auth,
  requierePermiso("editar_caja"),
  enTransaccion(eliminarIngreso)
);

// ========================================
// CONTABLE
// ========================================

router.put(
  "/:id/ingresos/:ingresoId/contable",
  auth,
  requierePermiso("editar_caja"),
  enTransaccion(actualizarContable)
);

// ========================================
// EGRESOS
// ========================================

router.post(
  "/:id/egresos/:categoria",
  auth,
  requierePermiso("editar_caja"),
  enTransaccion(agregarEgreso)
);

router.put(
  "/:id/egresos/:categoria/:egresoId",
  auth,
  requierePermiso("editar_caja"),
  enTransaccion(actualizarEgreso)
);

router.delete(
  "/:id/egresos/:categoria/:egresoId",
  auth,
  requierePermiso("editar_caja"),
  enTransaccion(eliminarEgreso)
);

// ========================================
// GASTOS POR BANCO
// ========================================

router.post(
  "/:id/gastos-banco",
  auth,
  requierePermiso("editar_caja"),
  enTransaccion(agregarGastoBanco)
);

router.put(
  "/:id/gastos-banco/:gastoId",
  auth,
  requierePermiso("editar_caja"),
  enTransaccion(actualizarGastoBanco)
);

router.delete(
  "/:id/gastos-banco/:gastoId",
  auth,
  requierePermiso("editar_caja"),
  enTransaccion(eliminarGastoBanco)
);

// ========================================
// CHEQUES
// ========================================

router.post(
  "/:id/cheques",
  auth,
  requierePermiso("editar_caja"),
  requierePermiso("crear_cheque"),
  enTransaccion(agregarCheque)
);

router.put(
  "/:id/cheques/:chequeId",
  auth,
  requierePermiso("editar_caja"),
  requierePermiso("editar_cheque"),
  enTransaccion(actualizarCheque)
);

router.delete(
  "/:id/cheques/:chequeId",
  auth,
  requierePermiso("editar_caja"),
  requierePermiso("editar_cheque"),
  enTransaccion(eliminarCheque)
);

// ========================================
// CAJA FUERTE
// ========================================

router.put(
  "/:id/caja-fuerte",
  auth,
  requierePermiso("editar_caja"),
  enTransaccion(actualizarCajaFuerte)
);

// ========================================
// CERRAR CAJA
// ========================================

router.post(
  "/:id/cerrar",
  auth,
  requierePermiso("cerrar_caja"),
  enTransaccion(cerrarCaja)
);

module.exports =
  router;