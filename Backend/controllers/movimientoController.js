const Movimiento = require("../models/Movimiento");
const Stock = require("../models/Stock");

const {
  MENSAJE_CANTIDAD,
  LARGO_MAXIMO_ORDEN,
  esCantidadValida,
  normalizarTexto,
  errorDeProducto,
  errorDeItems,
  moverStock,
  ingresarItems,
} = require("../utils/movimientosStock");

const ingreso = async (req, res) => {
  try {
    const {
      productoId,
      cantidad,
      observacion,
    } = req.body;

    if (!esCantidadValida(cantidad)) {
      return res.status(400).json({
        mensaje: MENSAJE_CANTIDAD,
      });
    }

    const errorProducto =
      await errorDeProducto(productoId);

    if (errorProducto) {
      return res
        .status(errorProducto.codigo)
        .json({
          mensaje: errorProducto.mensaje,
        });
    }

    const movimiento = await moverStock({
      productoId,
      usuarioId: req.usuario._id,
      tipo: "INGRESO",
      cantidad,
      observacion:
        normalizarTexto(observacion),
    });

    if (!movimiento) {
      return res.status(404).json({
        mensaje: "Stock no encontrado",
      });
    }

    res.status(201).json(movimiento);
  } catch (error) {
    res.status(500).json({
      mensaje: error.message,
    });
  }
};

// ========================================
// INGRESO MASIVO
// ========================================
//
// Se registran todos los ítems o ninguno.
//
// ========================================

const ingresoMasivo = async (req, res) => {
  try {
    const { items, observacion } = req.body;

    const errorItems =
      await errorDeItems(items);

    if (errorItems) {
      return res
        .status(errorItems.codigo)
        .json({
          mensaje: errorItems.mensaje,
        });
    }

    const texto =
      normalizarTexto(observacion);

    const registrados = await ingresarItems({
      items,
      usuarioId: req.usuario._id,
      observacion: texto
        ? `Ingreso masivo: ${texto}`
        : "Ingreso masivo",
      enTransaccion: req.enTransaccion,
    });

    return res.status(201).json({
      mensaje: "Ingreso masivo registrado",
      registrados,
    });

  } catch (error) {

    console.error(
      "Error en ingreso masivo:",
      error
    );

    return res.status(500).json({
      mensaje: error.incompleto
        ? "El ingreso masivo falló y quedó incompleto. " +
          "Revisá el historial antes de volver a cargarlo."
        : "No se pudo completar el ingreso masivo. No se registró ningún ítem.",
    });
  }
};

const egreso = async (req, res) => {
  try {
    const {
      productoId,
      cantidad,
      observacion,
    } = req.body;

    const orden =
      normalizarTexto(req.body.orden);

    if (orden.length > LARGO_MAXIMO_ORDEN) {
      return res.status(400).json({
        mensaje:
          `El número de orden admite hasta ${LARGO_MAXIMO_ORDEN} caracteres`,
      });
    }

    if (!esCantidadValida(cantidad)) {
      return res.status(400).json({
        mensaje: MENSAJE_CANTIDAD,
      });
    }

    const errorProducto =
      await errorDeProducto(productoId);

    if (errorProducto) {
      return res
        .status(errorProducto.codigo)
        .json({
          mensaje: errorProducto.mensaje,
        });
    }

    const movimiento = await moverStock({
      productoId,
      usuarioId: req.usuario._id,
      tipo: "EGRESO",
      cantidad,
      orden,
      observacion:
        normalizarTexto(observacion),
    });

    if (!movimiento) {

      const stock =
        await Stock.findOne({ productoId });

      if (!stock) {
        return res.status(404).json({
          mensaje: "Stock no encontrado",
        });
      }

      return res.status(400).json({
        mensaje:
          `Stock insuficiente. Disponible: ${stock.hojas} hojas`,
      });
    }

    res.status(201).json(movimiento);
  } catch (error) {
    res.status(500).json({
      mensaje: error.message,
    });
  }
};

const ajuste = async (req, res) => {
  try {
    const {
      productoId,
      nuevoStock,
      stockEsperado,
      observacion,
    } = req.body;

    if (
      !Number.isSafeInteger(nuevoStock) ||
      nuevoStock < 0
    ) {
      return res.status(400).json({
        mensaje:
          "El stock debe ser un número entero, cero o mayor, sin puntos ni comas",
      });
    }

    const errorProducto =
      await errorDeProducto(productoId);

    if (errorProducto) {
      return res
        .status(errorProducto.codigo)
        .json({
          mensaje: errorProducto.mensaje,
        });
    }

    const stock = await Stock.findOne({
      productoId,
    });

    if (!stock) {
      return res.status(404).json({
        mensaje: "Stock no encontrado",
      });
    }

    const stockAnterior = stock.hojas;

    // stockEsperado es el valor que el usuario tenía en pantalla.
    // Si otro usuario movió stock en el medio, el ajuste
    // borraría ese movimiento.

    const cambioEnPantalla =
      typeof stockEsperado === "number" &&
      stockEsperado !== stockAnterior;

    const actualizado =
      cambioEnPantalla
        ? null
        : await Stock.findOneAndUpdate(
            {
              productoId,
              hojas: stockAnterior,
            },
            { $set: { hojas: nuevoStock } }
          );

    if (!actualizado) {
      return res.status(409).json({
        mensaje:
          "El stock cambió mientras hacías el ajuste. Revisá el valor actual y volvé a intentarlo.",
      });
    }

    try {

      const movimiento = await Movimiento.create({
        productoId,
        usuario: req.usuario._id,
        tipo: "AJUSTE",
        cantidad: 0,
        stockAnterior,
        stockNuevo: nuevoStock,
        valorMostradoWidget:
          `${stockAnterior} → ${nuevoStock} hojas`,
        observacion:
          normalizarTexto(observacion),
      });

      return res.status(201).json(movimiento);

    } catch (error) {

      // Sin historial no puede quedar el cambio de stock.
      await Stock.updateOne(
        { productoId },
        { $inc: { hojas: stockAnterior - nuevoStock } }
      );

      throw error;
    }
  } catch (error) {
    res.status(500).json({
      mensaje: error.message,
    });
  }
};

// "AAAA-MM-DD" representa el día completo en hora local.
function limiteDeFecha(fecha, hora) {
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha)
    ? new Date(`${fecha}T${hora}`)
    : new Date(fecha);
}

const obtenerMovimientos = async (
  req,
  res
) => {
  try {
    const {
      productoId,
      tipo,
      fechaDesde,
      fechaHasta,
    } = req.query;

    const filtros = {};

    if (productoId) {
      filtros.productoId = productoId;
    }

    if (tipo) {
      filtros.tipo = tipo;
    }

    if (fechaDesde || fechaHasta) {
      filtros.createdAt = {};

      if (fechaDesde) {
        filtros.createdAt.$gte =
          limiteDeFecha(fechaDesde, "00:00:00");
      }

      if (fechaHasta) {
        filtros.createdAt.$lte =
          limiteDeFecha(fechaHasta, "23:59:59.999");
      }
    }

    const movimientos =
      await Movimiento.find(filtros)
        .populate("productoId")
        .populate("usuario", "nombre color")
        .sort({
          createdAt: -1,
        });

    res.json(movimientos);
  } catch (error) {
    res.status(500).json({
      mensaje: error.message,
    });
  }
};

module.exports = {
  ingreso,
  ingresoMasivo,
  egreso,
  ajuste,
  obtenerMovimientos,
};