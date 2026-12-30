const dgram = require("dgram");
const net = require("net");

const { esHuella } = require("./confianza");

const DISCOVERY_PORT = 41234;

// Cualquier equipo de la red puede enviar anuncios:
// se limita cuántos distintos se analizan.
const MAXIMO_ANUNCIOS = 20;

// =====================================================
// LEER ANUNCIO
// =====================================================

function leerAnuncio(mensaje, ip) {
  let datos;

  try {
    datos = JSON.parse(mensaje.toString());
  } catch {
    return null;
  }

  if (
    datos?.servicio !== "stock-papel" ||
    datos.id !== "servidor-principal"
  ) {
    return null;
  }

  const segura = datos.puertoSeguro !== undefined;
  const puerto = segura ? datos.puertoSeguro : datos.puerto;

  if (
    !net.isIPv4(ip) ||
    !Number.isInteger(puerto) ||
    puerto < 1 ||
    puerto > 65535 ||
    (segura && !esHuella(datos.huella))
  ) {
    return null;
  }

  return {
    id: datos.id,
    ip,
    puerto,
    huella: segura ? datos.huella : null,
    url: `${segura ? "https" : "http"}://${ip}:${puerto}`,
  };
}

// =====================================================
// ESCUCHAR ANUNCIOS
// =====================================================
//
// Avisa una vez por cada servidor distinto que se anuncia. Devuelve
// una función para dejar de escuchar.
//
// "conocidas" son las huellas de los servidores de confianza: se atienden
// siempre, aunque alguien sature la red con anuncios falsos.
//
// =====================================================

function escucharServidores(alEncontrar, conocidas = new Set()) {
  const socket = dgram.createSocket("udp4");
  const vistos = new Set();
  let desconocidos = 0;
  let cerrado = false;

  function cerrar() {
    if (!cerrado) {
      cerrado = true;
      socket.close();
    }
  }

  socket.on("message", (mensaje, { address }) => {
    const servidor = leerAnuncio(mensaje, address);

    if (!servidor) {
      return;
    }

    const clave = `${servidor.url} ${servidor.huella}`;

    if (vistos.has(clave)) {
      return;
    }

    if (
      !conocidas.has(servidor.huella) &&
      ++desconocidos > MAXIMO_ANUNCIOS
    ) {
      return;
    }

    vistos.add(clave);

    // Si no respondió, se vuelve a probar con el próximo anuncio.
    Promise.resolve(alEncontrar(servidor)).then((aceptado) => {
      if (!aceptado && conocidas.has(servidor.huella)) {
        vistos.delete(clave);
      }
    });
  });

  socket.on("error", (error) => {
    console.log("Error UDP:", error.message);
    cerrar();
  });

  socket.bind(DISCOVERY_PORT, "0.0.0.0");

  return cerrar;
}

module.exports = {
  leerAnuncio,
  escucharServidores,
};
