const mongoose = require("mongoose");

// Todas las consultas hechas dentro de una transacción
// usan su sesión, sin tener que pasarla en cada una.
mongoose.set("transactionAsyncLocalStorage", true);

// ========================================
// TODO O NADA
// ========================================
//
// Una operación guarda en varios lugares: la caja, el cheque y el
// historial, por ejemplo. Si algo falla o el servidor se apaga a mitad
// de camino, MongoDB descarta todo lo que se haya llegado a escribir.
//
// Las transacciones necesitan que MongoDB funcione como "replica set".
// Stock Papel Server lo configura solo. Con un MongoDB común (desarrollo),
// los controladores siguen deshaciendo los cambios por su cuenta.
//
// ========================================

let admiteTransacciones = null;

mongoose.connection.on("connected", () => {
  admiteTransacciones = null;
});

async function consultarTransacciones() {
  const { setName } = await mongoose.connection.db
    .admin()
    .command({ hello: 1 });

  if (!setName) {
    console.warn(
      "MongoDB no está configurado como replica set: se trabaja sin transacciones."
    );
  }

  return Boolean(setName);
}

function hayTransacciones() {
  admiteTransacciones ??= consultarTransacciones().catch((error) => {
    admiteTransacciones = null;
    throw error;
  });

  return admiteTransacciones;
}

// Las operaciones se registran de a una: así, dos usuarios a la vez
// esperan su turno en lugar de chocar entre sí.
let turno = Promise.resolve();

function enTurno(tarea) {
  const resultado = turno.then(tarea);

  turno = resultado.catch(() => {});

  return resultado;
}

class OperacionRechazada extends Error {}

// Envuelve un controlador. La respuesta se envía recién cuando los datos
// quedaron guardados; si es un error, no se guarda nada.
function enTransaccion(controlador) {
  return async (req, res) => {
    let codigo;
    let cuerpo;

    const respuesta = {
      status(valor) {
        codigo = valor;
        return this;
      },
      json(valor) {
        cuerpo = valor;
        return this;
      },
    };

    const ejecutar = async () => {
      codigo = 200;
      cuerpo = undefined;

      await controlador(req, respuesta);

      if (codigo >= 400) {
        throw new OperacionRechazada();
      }
    };

    try {
      if (!(await hayTransacciones())) {
        return await controlador(req, res);
      }

      req.enTransaccion = true;

      await enTurno(() =>
        mongoose.connection.transaction(ejecutar)
      );
    } catch (error) {
      if (!(error instanceof OperacionRechazada)) {
        console.error("No se pudo completar la operación:", error);

        codigo = 500;
        cuerpo = {
          mensaje:
            "No se pudo confirmar la operación. Verificá si quedó registrada antes de volver a cargarla.",
        };
      }
    }

    return res.status(codigo).json(cuerpo);
  };
}

module.exports = { enTransaccion };
