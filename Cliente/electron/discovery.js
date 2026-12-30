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
    nombre: "Stock Papel",
    ip,
    puerto,
    huella: segura ? datos.huella : null,
    url: `${segura ? "https" : "http"}://${ip}:${puerto}`,
  };
}

// =====================================================
// BUSCAR SERVIDOR
// =====================================================
//
// Consulta "aceptar" por cada servidor que se anuncia, y termina con el
// primero aceptado. Un anuncio falso no impide encontrar al verdadero.
//
// Devuelve { servidor, rechazados }.
//
// =====================================================

function buscarServidor(aceptar, timeout = 8000) {
  return new Promise((resolve) => {
    const socket = dgram.createSocket("udp4");
    const analizados = new Set();
    const rechazados = [];
    let finalizado = false;

    function finalizar(servidor) {
      if (finalizado) {
        return;
      }

      finalizado = true;
      clearTimeout(limite);

      try {
        socket.close();
      } catch {}

      resolve({ servidor, rechazados });
    }

    const limite = setTimeout(() => finalizar(null), timeout);

    socket.on("message", async (mensaje, { address }) => {
      const servidor = leerAnuncio(mensaje, address);

      if (!servidor) {
        return;
      }

      const clave = `${servidor.url} ${servidor.huella}`;

      if (
        analizados.has(clave) ||
        analizados.size >= MAXIMO_ANUNCIOS
      ) {
        return;
      }

      analizados.add(clave);

      if (await aceptar(servidor)) {
        finalizar(servidor);
      } else {
        rechazados.push(servidor);
      }
    });

    socket.on("error", (error) => {
      console.log("Error UDP:", error.message);
      finalizar(null);
    });

    socket.bind(DISCOVERY_PORT, "0.0.0.0");
  });
}

module.exports = {
  leerAnuncio,
  buscarServidor,
};
