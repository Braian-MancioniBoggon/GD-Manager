const mongoose = require("mongoose");

const Movimiento = require("../models/Movimiento");
const Stock = require("../models/Stock");
const Producto = require("../models/Producto");

// ========================================
// VALIDACIONES
// ========================================

function esIdValido(id) {
  return (
    typeof id === "string" &&
    mongoose.isValidObjectId(id)
  );
}

function esCantidadValida(cantidad) {
  return (
    Number.isSafeInteger(cantidad) &&
    cantidad > 0
  );
}

function normalizarTexto(texto) {
  return typeof texto === "string"
    ? texto.trim()
    : "";
}

const MENSAJE_CANTIDAD =
  "La cantidad debe ser un número entero mayor a cero, sin puntos ni comas";

// Devuelve { codigo, mensaje } si el producto no admite movimientos.
async function errorDeProducto(productoId) {
  if (!esIdValido(productoId)) {
    return {
      codigo: 400,
      mensaje: "Seleccioná un producto válido",
    };
  }

  const producto =
    await Producto.findById(productoId);

  if (!producto) {
    return {
      codigo: 404,
      mensaje: "Producto no encontrado",
    };
  }

  if (!producto.activo) {
    return {
      codigo: 400,
      mensaje: "El producto está desactivado",
    };
  }

  return null;
}

// ========================================
// SUMAR O RESTAR HOJAS
// ========================================
//
// MongoDB aplica la condición y el cambio en un
// solo paso: dos usuarios a la vez no se pisan ni
// pueden retirar más de lo que hay.
//
// Devuelve null si no hay stock que cumpla la condición.
//
// ========================================

async function moverStock({
  productoId,
  usuarioId,
  tipo,
  cantidad,
  observacion,
}) {
  const esEgreso = tipo === "EGRESO";

  const delta = esEgreso
    ? -cantidad
    : cantidad;

  const filtro = { productoId };

  if (esEgreso) {
    filtro.hojas = { $gte: cantidad };
  }

  const anterior =
    await Stock.findOneAndUpdate(
      filtro,
      { $inc: { hojas: delta } },
      { returnDocument: "before" }
    );

  if (!anterior) {
    return null;
  }

  try {

    return await Movimiento.create({
      productoId,
      usuario: usuarioId,
      tipo,
      cantidad,
      stockAnterior: anterior.hojas,
      stockNuevo: anterior.hojas + delta,
      valorMostradoWidget:
        `${esEgreso ? "-" : "+"}${cantidad} hojas`,
      observacion,
    });

  } catch (error) {

    // Sin historial no puede quedar el cambio de stock.
    await Stock.updateOne(
      { productoId },
      { $inc: { hojas: -delta } }
    );

    throw error;
  }
}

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
  const registrados = [];

  try {
    const { items, observacion } = req.body;

    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 500
    ) {
      return res.status(400).json({
        mensaje:
          "La lista debe tener entre 1 y 500 ítems",
      });
    }

    // Primero se valida toda la lista.

    for (const [indice, item] of items.entries()) {

      if (!esCantidadValida(item?.cantidad)) {
        return res.status(400).json({
          mensaje:
            `Ítem ${indice + 1}: ${MENSAJE_CANTIDAD}`,
        });
      }

      const errorProducto =
        await errorDeProducto(item.productoId);

      if (errorProducto) {
        return res
          .status(errorProducto.codigo)
          .json({
            mensaje:
              `Ítem ${indice + 1}: ${errorProducto.mensaje}`,
          });
      }
    }

    const texto =
      normalizarTexto(observacion);

    for (const item of items) {

      const movimiento = await moverStock({
        productoId: item.productoId,
        usuarioId: req.usuario._id,
        tipo: "INGRESO",
        cantidad: item.cantidad,
        observacion: texto
          ? `Ingreso masivo: ${texto}`
          : "Ingreso masivo",
      });

      if (!movimiento) {
        throw new Error(
          `Stock no encontrado para el producto ${item.productoId}`
        );
      }

      registrados.push({
        movimientoId: movimiento._id,
        productoId: item.productoId,
        cantidad: item.cantidad,
      });
    }

    return res.status(201).json({
      mensaje: "Ingreso masivo registrado",
      registrados: registrados.length,
    });

  } catch (error) {

    console.error(
      "Error en ingreso masivo:",
      error
    );

    // La transacción descarta todo. Sin ella,
    // se deshace lo que se haya llegado a registrar.

    try {

      while (
        !req.enTransaccion &&
        registrados.length > 0
      ) {

        const item =
          registrados[registrados.length - 1];

        await Stock.updateOne(
          { productoId: item.productoId },
          { $inc: { hojas: -item.cantidad } }
        );

        registrados.pop();

        await Movimiento.deleteOne({
          _id: item.movimientoId,
        });
      }

    } catch (errorReversion) {

      console.error(
        "No se pudo deshacer el ingreso masivo. Pendientes:",
        registrados,
        errorReversion
      );

      return res.status(500).json({
        mensaje:
          "El ingreso masivo falló y quedó incompleto. " +
          "Revisá el historial antes de volver a cargarlo.",
      });
    }

    return res.status(500).json({
      mensaje:
        "No se pudo completar el ingreso masivo. No se registró ningún ítem.",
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