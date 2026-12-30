const PedidoPapel = require("../models/PedidoPapel");

const {
  esIdValido,
  normalizarTexto,
  errorDeItems,
  ingresarItems,
} = require("../utils/movimientosStock");

const ESTADOS = ["PENDIENTE", "RECIBIDO", "CANCELADO"];

const LARGO_MAXIMO_TEXTO = 300;

const conDetalle = (consulta) =>
  consulta
    .populate("items.productoId")
    .populate("creadoPor", "nombre color")
    .populate("cerradoPor", "nombre color");

const responderError = (res, error, mensaje) => {
  console.error(mensaje, error);

  return res.status(500).json({ mensaje });
};

// ========================================
// DATOS DEL PEDIDO
// ========================================

// Devuelve { datos } o { error: { codigo, mensaje } }.
async function leerDatos({ items, proveedor, observacion } = {}) {
  const error = await errorDeItems(items);

  if (error) {
    return { error };
  }

  const datos = {
    items: items.map(({ productoId, cantidad }) => ({
      productoId,
      cantidad,
    })),
    proveedor: normalizarTexto(proveedor),
    observacion: normalizarTexto(observacion),
  };

  const distintos = new Set(
    items.map(({ productoId }) => productoId.toLowerCase())
  );

  if (distintos.size !== items.length) {
    return {
      error: {
        codigo: 400,
        mensaje: "Hay un papel repetido en el pedido",
      },
    };
  }

  if (
    datos.proveedor.length > LARGO_MAXIMO_TEXTO ||
    datos.observacion.length > LARGO_MAXIMO_TEXTO
  ) {
    return {
      error: {
        codigo: 400,
        mensaje:
          `El proveedor y el comentario admiten hasta ${LARGO_MAXIMO_TEXTO} caracteres`,
      },
    };
  }

  return { datos };
}

// ========================================
// CAMBIAR UN PEDIDO PENDIENTE
// ========================================
//
// MongoDB aplica la condición y el cambio en un solo paso: si dos
// usuarios lo marcan como recibido a la vez, solo uno suma las hojas.
//
// Devuelve el pedido anterior al cambio, o null si ya respondió.
//
// ========================================

async function cambiarPendiente(req, res, cambios) {
  const { id } = req.params;
  const { revision } = req.body || {};

  if (!esIdValido(id) || !Number.isSafeInteger(revision)) {
    res.status(400).json({ mensaje: "Pedido no válido" });
    return null;
  }

  const anterior = await PedidoPapel.findOneAndUpdate(
    { _id: id, estado: "PENDIENTE", revision },
    { $set: cambios, $inc: { revision: 1 } },
    { returnDocument: "before" }
  );

  if (anterior) {
    return anterior;
  }

  const actual = await PedidoPapel.findById(id);

  if (!actual) {
    res.status(404).json({ mensaje: "Pedido no encontrado" });
  } else {
    res.status(409).json({
      mensaje:
        actual.estado === "PENDIENTE"
          ? "Otro usuario modificó el pedido. Revisalo y volvé a intentarlo."
          : `El pedido ya figura como ${actual.estado.toLowerCase()}.`,
    });
  }

  return null;
}

// ========================================
// CONSULTAR
// ========================================

const obtenerPedidos = async (req, res) => {
  try {
    const { estado } = req.query;

    if (estado !== undefined && !ESTADOS.includes(estado)) {
      return res.status(400).json({
        mensaje: "Estado no válido",
      });
    }

    const pedidos = await conDetalle(
      PedidoPapel.find(estado ? { estado } : {})
    ).sort({ createdAt: -1 });

    return res.json(pedidos);
  } catch (error) {
    return responderError(
      res,
      error,
      "No se pudieron obtener los pedidos"
    );
  }
};

// ========================================
// CREAR
// ========================================

const crearPedido = async (req, res) => {
  try {
    const { datos, error } = await leerDatos(req.body);

    if (error) {
      return res
        .status(error.codigo)
        .json({ mensaje: error.mensaje });
    }

    const pedido = await PedidoPapel.create({
      ...datos,
      creadoPor: req.usuario._id,
    });

    return res.status(201).json(pedido);
  } catch (error) {
    return responderError(
      res,
      error,
      "No se pudo guardar el pedido"
    );
  }
};

// ========================================
// EDITAR
// ========================================

const editarPedido = async (req, res) => {
  try {
    const { datos, error } = await leerDatos(req.body);

    if (error) {
      return res
        .status(error.codigo)
        .json({ mensaje: error.mensaje });
    }

    const anterior = await cambiarPendiente(req, res, datos);

    return (
      anterior &&
      res.json({ mensaje: "Pedido actualizado" })
    );
  } catch (error) {
    return responderError(
      res,
      error,
      "No se pudo actualizar el pedido"
    );
  }
};

// ========================================
// CANCELAR
// ========================================

const cancelarPedido = async (req, res) => {
  try {
    const anterior = await cambiarPendiente(req, res, {
      estado: "CANCELADO",
      cerradoPor: req.usuario._id,
      cerradoEn: new Date(),
    });

    return (
      anterior &&
      res.json({ mensaje: "Pedido cancelado" })
    );
  } catch (error) {
    return responderError(
      res,
      error,
      "No se pudo cancelar el pedido"
    );
  }
};

// ========================================
// RECIBIR: SUMA LAS HOJAS AL STOCK
// ========================================

const recibirPedido = async (req, res) => {
  let pedido = null;

  try {
    pedido = await cambiarPendiente(req, res, {
      estado: "RECIBIDO",
      cerradoPor: req.usuario._id,
      cerradoEn: new Date(),
    });

    if (!pedido) {
      return;
    }

    const items = pedido.items.map(
      ({ productoId, cantidad }) => ({
        productoId: String(productoId),
        cantidad,
      })
    );

    // Un papel pudo haberse desactivado después del pedido.
    const errorItems = await errorDeItems(items);

    if (errorItems) {
      await volverAPendiente(req, pedido);

      return res
        .status(errorItems.codigo)
        .json({ mensaje: errorItems.mensaje });
    }

    const registrados = await ingresarItems({
      items,
      usuarioId: req.usuario._id,
      observacion: [
        pedido.proveedor
          ? `Pedido recibido de ${pedido.proveedor}`
          : "Pedido recibido",
        pedido.observacion,
      ]
        .filter(Boolean)
        .join(": "),
      pedidoId: pedido._id,
      enTransaccion: req.enTransaccion,
    });

    return res.json({
      mensaje: "Pedido recibido",
      registrados,
    });
  } catch (error) {
    // Si quedó incompleto sigue como recibido: volver a
    // recibirlo sumaría dos veces lo que ya entró.
    if (pedido && !error.incompleto) {
      try {
        await volverAPendiente(req, pedido);
      } catch (errorReversion) {
        error.incompleto = true;
        console.error(
          "No se pudo volver el pedido a pendiente:",
          errorReversion
        );
      }
    }

    return responderError(
      res,
      error,
      error.incompleto
        ? "La recepción falló y quedó incompleta. Revisá el historial y el stock."
        : "No se pudo recibir el pedido. No se sumó ninguna hoja."
    );
  }
};

// Con transacción no hace falta: MongoDB descarta el cambio.
async function volverAPendiente(req, pedido) {
  if (req.enTransaccion) {
    return;
  }

  await PedidoPapel.updateOne(
    { _id: pedido._id, estado: "RECIBIDO" },
    {
      $set: { estado: "PENDIENTE" },
      $unset: { cerradoPor: 1, cerradoEn: 1 },
      $inc: { revision: 1 },
    }
  );
}

module.exports = {
  obtenerPedidos,
  crearPedido,
  editarPedido,
  cancelarPedido,
  recibirPedido,
};
