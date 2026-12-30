// Frena las pruebas de contraseñas en serie.
// Se guarda en memoria: reiniciar el servidor lo pone en cero.

const VENTANA_MS = 15 * 60 * 1000;

const registros = new Map();

function limpiarVencidos(ahora) {
  for (const [clave, registro] of registros) {
    if (registro.vence <= ahora) {
      registros.delete(clave);
    }
  }
}

// Cuenta el intento antes de comprobar la contraseña, para que
// varios pedidos simultáneos no superen el máximo.
// Devuelve los minutos de espera, o 0 si puede continuar.
function registrarIntento(clave, maximo) {
  const ahora = Date.now();

  if (registros.size > 1000) {
    limpiarVencidos(ahora);
  }

  let registro = registros.get(clave);

  if (!registro || registro.vence <= ahora) {
    registro = {
      intentos: 0,
      vence: ahora + VENTANA_MS,
    };

    registros.set(clave, registro);
  }

  if (registro.intentos >= maximo) {
    return Math.ceil((registro.vence - ahora) / 60000);
  }

  registro.intentos += 1;

  return 0;
}

function olvidarIntentos(clave) {
  registros.delete(clave);
}

// Descuenta un intento que resultó correcto.
function descontarIntento(clave) {
  const registro = registros.get(clave);

  if (registro && registro.intentos > 0) {
    registro.intentos -= 1;
  }
}

module.exports = {
  registrarIntento,
  olvidarIntentos,
  descontarIntento,
};
