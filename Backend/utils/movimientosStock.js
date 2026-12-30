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

const LARGO_MAXIMO_ORDEN = 40;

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
  orden,
  pedidoId,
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
      orden,
      pedidoId,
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

// ========================================
// LISTAS DE PAPEL
// ========================================

const MAXIMO_ITEMS = 500;

// Devuelve { codigo, mensaje } si algún ítem no se puede ingresar.
async function errorDeItems(items) {
  if (
    !Array.isArray(items) ||
    items.length === 0 ||
    items.length > MAXIMO_ITEMS
  ) {
    return {
      codigo: 400,
      mensaje:
        `La lista debe tener entre 1 y ${MAXIMO_ITEMS} ítems`,
    };
  }

  for (const [indice, item] of items.entries()) {
    const error = esCantidadValida(item?.cantidad)
      ? await errorDeProducto(item.productoId)
      : { codigo: 400, mensaje: MENSAJE_CANTIDAD };

    if (error) {
      return {
        codigo: error.codigo,
        mensaje:
          `Ítem ${indice + 1}: ${error.mensaje}`,
      };
    }
  }

  return null;
}

// Ingresa todos los ítems o ninguno. La transacción descarta todo si
// algo falla; sin ella, se deshace lo que se haya llegado a registrar.
// El error lleva "incompleto" si tampoco se pudo deshacer.
async function ingresarItems({
  items,
  usuarioId,
  observacion,
  pedidoId,
  enTransaccion,
}) {
  const registrados = [];

  try {

    for (const { productoId, cantidad } of items) {
      const movimiento = await moverStock({
        productoId,
        usuarioId,
        tipo: "INGRESO",
        cantidad,
        observacion,
        pedidoId,
      });

      if (!movimiento) {
        throw new Error(
          `Stock no encontrado para el producto ${productoId}`
        );
      }

      registrados.push({
        movimientoId: movimiento._id,
        productoId,
        cantidad,
      });
    }

    return registrados.length;

  } catch (error) {

    try {

      while (
        !enTransaccion &&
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
        "No se pudo deshacer el ingreso. Pendientes:",
        registrados,
        errorReversion
      );

      error.incompleto = true;
    }

    throw error;
  }
}

module.exports = {
  MENSAJE_CANTIDAD,
  LARGO_MAXIMO_ORDEN,
  esIdValido,
  esCantidadValida,
  normalizarTexto,
  errorDeProducto,
  errorDeItems,
  moverStock,
  ingresarItems,
};
