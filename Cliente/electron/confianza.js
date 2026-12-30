const crypto = require("crypto");
const https = require("https");

// El cliente reconoce a su servidor por la huella del certificado:
// nadie puede presentarlo sin tener la clave guardada en el servidor.

const esHuella = (valor) =>
  typeof valor === "string" &&
  /^[0-9A-F]{64}$/.test(valor);

const huellaDe = (certificado) =>
  new crypto.X509Certificate(certificado)
    .fingerprint256.replaceAll(":", "");

// El mismo código que muestra Stock Papel Server.
const codigoDe = (huella) =>
  huella
    .slice(0, 20)
    .match(/.{4}/g)
    .join("-");

// Comprueba que en esa dirección responda el servidor con esa huella.
function comprobarServidor(url, huella) {
  return new Promise((resolve) => {
    if (!esHuella(huella) || !String(url).startsWith("https://")) {
      resolve(false);
      return;
    }

    const peticion = https.get(
      `${url}/api`,
      {
        agent: false,
        timeout: 3000,
        // Es un certificado propio: se valida por su huella, acá abajo.
        rejectUnauthorized: false,
      },
      (respuesta) => {
        const { raw } = respuesta.socket.getPeerCertificate();

        respuesta.resume();
        resolve(
          Boolean(raw) &&
            huellaDe(raw) === huella &&
            respuesta.statusCode === 200
        );
      }
    );

    peticion.on("timeout", () => peticion.destroy());
    peticion.on("error", () => resolve(false));
  });
}

module.exports = {
  esHuella,
  huellaDe,
  codigoDe,
  comprobarServidor,
};
