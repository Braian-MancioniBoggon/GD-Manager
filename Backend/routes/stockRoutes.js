const express = require("express");

const {
    obtenerStock, 
    obtenerStockBajoMinimo,
    obtenerStockCompleto,
} = require("../controllers/stockController");

const auth = require("../middlewares/auth");
const requierePermiso = require("../middlewares/autorizacion");
const { LECTURA_STOCK } = require("../middlewares/autorizacion");

const router = express.Router();

router.use(auth, requierePermiso(...LECTURA_STOCK));

router.get("/bajo-minimo", obtenerStockBajoMinimo);

router.get("/", obtenerStock);

router.get("/completo", obtenerStockCompleto);

module.exports = router;