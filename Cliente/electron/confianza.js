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

const LARGO_MAXIMO_RESPUESTA = 10000;

// El nombre lo escribe otra PC: se muestra acotado y en una sola línea.
function limpiarNombre(nombre) {
  const texto =
    typeof nombre === "string"
      ? nombre.replace(/[\p{C}\s]+/gu, " ").trim().slice(0, 40)
      : "";

  return texto || "Servidor sin nombre";
}

// Comprueba que en esa dirección responda el servidor con esa huella.
// Devuelve { nombre }, o null si no es él.
function comprobarServidor(url, huella) {
  return new Promise((resolve) => {
    if (!esHuella(huella) || !String(url).startsWith("https://")) {
      resolve(null);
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

        if (
          !raw ||
          huellaDe(raw) !== huella ||
          respuesta.statusCode !== 200
        ) {
          peticion.destroy();
          resolve(null);
          return;
        }

        let texto = "";

        respuesta.setEncoding("utf8");
        respuesta.on("data", (parte) => {
          texto += parte;

          if (texto.length > LARGO_MAXIMO_RESPUESTA) {
            peticion.destroy();
            resolve(null);
          }
        });
        respuesta.on("error", () => resolve(null));
        respuesta.on("end", () => {
          let nombre;

          try {
            ({ nombre } = JSON.parse(texto));
          } catch {}

          resolve({ nombre: limpiarNombre(nombre) });
        });
      }
    );

    peticion.on("timeout", () => peticion.destroy());
    peticion.on("error", () => resolve(null));
  });
}

module.exports = {
  esHuella,
  huellaDe,
  codigoDe,
  limpiarNombre,
  comprobarServidor,
};
