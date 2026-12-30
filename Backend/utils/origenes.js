// Orígenes que pueden usar la API desde un navegador.
//
// La interfaz se sirve desde este mismo servidor, así que casi nunca
// hace falta. La excepción es el cliente de escritorio cuando el servidor
// cambia de IP: la página abierta conserva la dirección anterior.
// Por eso se aceptan direcciones de la red local en el mismo puerto.

const HOST_LOCAL =
  /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|169\.254\.\d+\.\d+)$/;

function esOrigenPermitido(origen, puerto, protocolo = "http:") {
  try {
    const url = new URL(origen);

    return (
      url.protocol === protocolo &&
      Number(url.port || (protocolo === "https:" ? 443 : 80)) ===
        Number(puerto) &&
      HOST_LOCAL.test(url.hostname)
    );
  } catch {
    return false;
  }
}

module.exports = {
  esOrigenPermitido,
};
