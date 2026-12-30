const Cheque = require("../models/Cheque");
const Caja = require("../models/Caja");
const MovimientoCheque = require("../models/MovimientoCheque");
const MovimientoCaja = require("../models/MovimientoCaja");


function validarTipoYCuenta(tipoRecibido, cuentaRecibida) {
  const tipo = tipoRecibido || "CHEQUE";

  if (!["CHEQUE", "ECHEQ"].includes(tipo)) {
    return {
      error: "El tipo de cheque no es válido.",
    };
  }

  if (tipo === "ECHEQ") {
    return {
      tipo: "ECHEQ",
      cuenta: null,
    };
  }

  if (!["B", "V"].includes(cuentaRecibida)) {
    return {
      error: "Los cheques físicos deben tener cuenta B o V.",
    };
  }

  return {
    tipo: "CHEQUE",
    cuenta: cuentaRecibida,
  };
}


// ========================================
// CREAR CHEQUE
// ========================================

async function crearCheque(
  req,
  res
) {
  try {

    const {
      cajaId,
      numero,
      tipo,
      cuenta,
      banco,
      librador,
      importe,
      fechaEmision,
      fechaVencimiento,
      observaciones,
    } = req.body;

    if (
      !cajaId ||
      !numero ||
      !banco ||
      !librador ||
      importe === undefined ||
      !fechaEmision ||
      !fechaVencimiento
    ) {
      return res.status(400).json({
        mensaje:
          "Faltan datos del cheque",
      });
    }

    const caja =
      await Caja.findById(
        cajaId
      );

    if (!caja) {
      return res.status(404).json({
        mensaje:
          "Caja no encontrada",
      });
    }

    if (caja.estado === "CERRADA") {
      return res.status(400).json({
        mensaje:
          "No se pueden agregar cheques a una caja cerrada",
      });
    }

    
    const clasificacion = validarTipoYCuenta(tipo, cuenta);

    if (clasificacion.error) {
      return res.status(400).json({
        mensaje: clasificacion.error,
      });
    }


    const importeNumero =
      Number(importe);

    if (
      Number.isNaN(
        importeNumero
      ) ||
      importeNumero <= 0
    ) {
      return res.status(400).json({
        mensaje:
          "El importe no es válido",
      });
    }

    const cheque =
      await Cheque.create({
        numero,
        tipo: clasificacion.tipo,
        banco,
        librador,
        importe: importeNumero,
        cuenta: clasificacion.cuenta,
        fechaEmision,
        fechaVencimiento,

        estado: "PENDIENTE",

        fechaDeposito: null,
        fechaEntrega: null,

        entregadoA: "",

        observaciones:
          observaciones || "",

        creadoPor:
          req.usuario._id,
      });

    caja.cheques.push({
      chequeId:
        cheque._id,
    });

    try {

      await caja.save();

    } catch (error) {

      // Un cheque sin caja no se puede depositar ni entregar.
      await Cheque.findByIdAndDelete(cheque._id);

      throw error;
    }

    await MovimientoCheque.create({
      chequeId:
        cheque._id,

      usuarioId:
        req.usuario._id,

      tipo: "CREADO",

      estadoAnterior: null,
      estadoNuevo: "PENDIENTE",

      detalle:
        "Cheque creado",
    });

    await MovimientoCaja.create({
      cajaId:
        caja._id,

      usuarioId:
        req.usuario._id,

      tipo: "CHEQUE",

      referenciaId:
        cheque._id,

      detalle:
        `Ingreso de cheque #${numero}`,

      datos: {
        numero,
        tipo,
        banco,
        librador,
        importe: importeNumero,
        cuenta,
      },
    });

    return res.status(201).json({
      mensaje:
        "Cheque creado correctamente",
      cheque,
    });

  } catch (error) {

    console.error(
      "Error creando cheque:",
      error
    );

    return res.status(500).json({
      mensaje:
        "No se pudo crear el cheque",
    });
  }
}

// ========================================
// OBTENER CHEQUES
// ========================================

async function obtenerCheques(
  req,
  res
) {
  try {

    const {
      estado,
    } = req.query;

    const filtro = {};

    if (
      estado &&
      [
        "PENDIENTE",
        "DEPOSITADO",
        "ENTREGADO",
      ].includes(estado)
    ) {
      filtro.estado =
        estado;
    }

    const cheques =
      await Cheque.find(filtro)
        .populate(
          "creadoPor",
          "nombre color avatar"
        )
        .sort({
          fechaVencimiento: 1,
        });

    return res.json({
      cheques,
    });

  } catch (error) {

    console.error(
      "Error obteniendo cheques:",
      error
    );

    return res.status(500).json({
      mensaje:
        "No se pudieron obtener los cheques",
    });
  }
}

// ========================================
// OBTENER CHEQUE
// ========================================

async function obtenerCheque(
  req,
  res
) {
  try {

    const cheque =
      await Cheque.findById(
        req.params.id
      ).populate(
        "creadoPor",
        "nombre color avatar"
      );

    if (!cheque) {
      return res.status(404).json({
        mensaje:
          "Cheque no encontrado",
      });
    }

    return res.json({
      cheque,
    });

  } catch (error) {

    console.error(
      "Error obteniendo cheque:",
      error
    );

    return res.status(500).json({
      mensaje:
        "No se pudo obtener el cheque",
    });
  }
}

// ========================================
// EDITAR CHEQUE
// ========================================

async function editarCheque(
  req,
  res
) {
  try {

    const cheque =
      await Cheque.findById(
        req.params.id
      );

    if (!cheque) {
      return res.status(404).json({
        mensaje:
          "Cheque no encontrado",
      });
    }

    if (cheque.estado !== "PENDIENTE") {
      return res.status(400).json({
        mensaje:
          "Solo se pueden editar cheques pendientes",
      });
    }

    const camposPermitidos = [
      "numero",
      "tipo",
      "banco",
      "librador",
      "importe",
      "cuenta",
      "fechaEmision",
      "fechaVencimiento",
      "observaciones",
    ];

    const cambios = {};

    camposPermitidos.forEach(
      (campo) => {

        if (
          req.body[campo] !==
          undefined
        ) {
          cambios[campo] =
            req.body[campo];
        }

      }
    );

    if (
      cambios.importe !==
      undefined
    ) {

      cambios.importe =
        Number(
          cambios.importe
        );

      if (
        Number.isNaN(
          cambios.importe
        ) ||
        cambios.importe <= 0
      ) {
        return res.status(400).json({
          mensaje:
            "El importe no es válido",
        });
      }
    }

    const tipoFinal = req.body.tipo ?? cheque.tipo ?? "CHEQUE";
    const cuentaFinal = req.body.cuenta !== undefined
      ? req.body.cuenta
      : cheque.cuenta;

    const clasificacion = validarTipoYCuenta(
      tipoFinal,
      cuentaFinal
    );

    if (clasificacion.error) {
      return res.status(400).json({
        mensaje: clasificacion.error,
      });
    }

    cambios.tipo = clasificacion.tipo;
    cambios.cuenta = clasificacion.cuenta;

    const copiarDatos = () =>
      Object.fromEntries(
        camposPermitidos.map((campo) => [campo, cheque[campo]])
      );

    const datosAnteriores = copiarDatos();

    Object.assign(
      cheque,
      cambios
    );

    await cheque.save();

    await MovimientoCheque.create({
      chequeId:
        cheque._id,

      usuarioId:
        req.usuario._id,

      tipo: "EDITADO",

      estadoAnterior:
        cheque.estado,

      estadoNuevo:
        cheque.estado,

      detalle:
        "Cheque editado",

      datos: {
        anterior: datosAnteriores,
        nuevo: copiarDatos(),
      },
    });

    return res.json({
      mensaje:
        "Cheque actualizado",
      cheque,
    });

  } catch (error) {

    if (error?.name === "VersionError") {
      return res.status(409).json({
        mensaje:
          "Otro usuario modificó el cheque al mismo tiempo. " +
          "No se guardó el cambio: revisalo y volvé a intentarlo.",
      });
    }

    console.error(
      "Error editando cheque:",
      error
    );

    return res.status(500).json({
      mensaje:
        "No se pudo editar el cheque",
    });
  }
}

// ========================================
// DEPOSITAR CHEQUE
// ========================================

async function depositarCheque(
  req,
  res
) {
  try {

    let cheque =
      await Cheque.findById(
        req.params.id
      );

    if (!cheque) {
      return res.status(404).json({
        mensaje:
          "Cheque no encontrado",
      });
    }

    if (
      cheque.estado !==
      "PENDIENTE"
    ) {
      return res.status(400).json({
        mensaje:
          "El cheque no está pendiente",
      });
    }

    // ========================================
    // BUSCAR LA CAJA
    // ========================================

    const caja =
      await Caja.findOne({
        "cheques.chequeId":
          cheque._id,
      });

    if (!caja) {
      return res.status(404).json({
        mensaje:
          "No se encontró la caja asociada al cheque",
      });
    }

    const estadoAnterior =
      cheque.estado;

    // ========================================
    // ACTUALIZAR CHEQUE
    // ========================================

    // La condición evita que dos usuarios depositen
    // y entreguen el mismo cheque a la vez.

    cheque =
      await Cheque.findOneAndUpdate(
        {
          _id: cheque._id,
          estado: "PENDIENTE",
        },
        {
          $set: {
            estado: "DEPOSITADO",
            fechaDeposito: new Date(),
          },
          $inc: { __v: 1 },
        },
        {
          returnDocument: "after",
          runValidators: true,
        }
      );

    if (!cheque) {
      return res.status(409).json({
        mensaje:
          "El cheque ya no está pendiente: otro usuario lo modificó",
      });
    }

    // ========================================
    // HISTORIAL DEL CHEQUE
    // ========================================

    await MovimientoCheque.create({
      chequeId:
        cheque._id,

      usuarioId:
        req.usuario._id,

      tipo:
        "DEPOSITADO",

      estadoAnterior,

      estadoNuevo:
        "DEPOSITADO",

      detalle:
        "Cheque depositado",
    });

    // ========================================
    // HISTORIAL DE LA CAJA
    // ========================================

    await MovimientoCaja.create({
      cajaId:
        caja._id,

      usuarioId:
        req.usuario._id,

      tipo:
        "CHEQUE_DEPOSITADO",

      referenciaId:
        cheque._id,

      detalle:
        `Cheque depositado #${cheque.numero}`,

      datos: {
        numero: cheque.numero,
        tipo: cheque.tipo,
        banco: cheque.banco,
        librador: cheque.librador,
        importe: cheque.importe,
        cuenta: cheque.cuenta,
        fechaVencimiento: cheque.fechaVencimiento,
        fechaDeposito: cheque.fechaDeposito,
      },
    });

    return res.json({
      mensaje:
        "Cheque marcado como depositado",
      cheque,
    });

  } catch (error) {

    console.error(
      "Error depositando cheque:",
      error
    );

    return res.status(500).json({
      mensaje:
        "No se pudo depositar el cheque",
    });
  }
}

// ========================================
// ENTREGAR CHEQUE
// ========================================

async function entregarCheque(
  req,
  res
) {
  try {

    let cheque =
      await Cheque.findById(
        req.params.id
      );

    if (!cheque) {
      return res.status(404).json({
        mensaje:
          "Cheque no encontrado",
      });
    }

    if (
      cheque.estado !==
      "PENDIENTE"
    ) {
      return res.status(400).json({
        mensaje:
          "El cheque no está pendiente",
      });
    }

    // ========================================
    // DATOS DE LA ENTREGA
    // ========================================

    const entregadoA =
      String(
        req.body.entregadoA || ""
      ).trim();

    if (!entregadoA) {
      return res.status(400).json({
        mensaje:
          "Debe indicar a quién se entrega el cheque",
      });
    }

    // ========================================
    // BUSCAR LA CAJA QUE CONTIENE EL CHEQUE
    // ========================================

    const caja =
      await Caja.findOne({
        "cheques.chequeId":
          cheque._id,
      });

    if (!caja) {
      return res.status(404).json({
        mensaje:
          "No se encontró la caja asociada al cheque",
      });
    }

    const estadoAnterior =
      cheque.estado;

    // ========================================
    // ACTUALIZAR CHEQUE
    // ========================================

    // La condición evita que dos usuarios depositen
    // y entreguen el mismo cheque a la vez.

    cheque =
      await Cheque.findOneAndUpdate(
        {
          _id: cheque._id,
          estado: "PENDIENTE",
        },
        {
          $set: {
            estado: "ENTREGADO",
            fechaEntrega: new Date(),
            entregadoA,
          },
          $inc: { __v: 1 },
        },
        {
          returnDocument: "after",
          runValidators: true,
        }
      );

    if (!cheque) {
      return res.status(409).json({
        mensaje:
          "El cheque ya no está pendiente: otro usuario lo modificó",
      });
    }

    // ========================================
    // HISTORIAL DEL CHEQUE
    // ========================================

    await MovimientoCheque.create({
      chequeId:
        cheque._id,

      usuarioId:
        req.usuario._id,

      tipo:
        "ENTREGADO",

      estadoAnterior,

      estadoNuevo:
        "ENTREGADO",

      detalle:
        `Cheque entregado a ${entregadoA}`,
    });

    // ========================================
    // HISTORIAL DE LA CAJA
    // ========================================

    await MovimientoCaja.create({
      cajaId:
        caja._id,

      usuarioId:
        req.usuario._id,

      tipo:
        "CHEQUE_ENTREGADO",

      referenciaId:
        cheque._id,

      detalle:
        `Cheque entregado #${cheque.numero}`,

      datos: {
        numero: cheque.numero,
        tipo: cheque.tipo,
        banco: cheque.banco,
        librador: cheque.librador,
        importe: cheque.importe,
        cuenta: cheque.cuenta,
        fechaVencimiento: cheque.fechaVencimiento,
        fechaEntrega: cheque.fechaEntrega,
        entregadoA: entregadoA,
      },
    });

    return res.json({
      mensaje:
        "Cheque marcado como entregado",
      cheque,
    });

  } catch (error) {

    console.error(
      "Error entregando cheque:",
      error
    );

    return res.status(500).json({
      mensaje:
        "No se pudo entregar el cheque",
    });
  }
}

module.exports = {
  crearCheque,
  obtenerCheques,
  obtenerCheque,
  editarCheque,
  depositarCheque,
  entregarCheque,
};