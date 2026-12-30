const express = require("express");

const auth = require("../middlewares/auth");
const requierePermiso = require("../middlewares/autorizacion");
const { LECTURA_STOCK } = require("../middlewares/autorizacion");

const router = express.Router();

router.use(auth);

const { obtenerStockCritico, stockProximo, ultimosMovimientos, } = require("../controllers/dashboardController");

router.get( "/stock-critico", requierePermiso(...LECTURA_STOCK), obtenerStockCritico );
router.get( "/stock-proximo", requierePermiso(...LECTURA_STOCK), stockProximo );
router.get( "/ultimos-movimientos", requierePermiso("ver_historial"), ultimosMovimientos );

module.exports = router;