const fs = require("fs");
const os = require("os");

// Nombre que ven los clientes al elegir a qué servidor conectarse.
// Se lee en cada consulta: al cambiarlo en Stock Papel Server
// no hace falta reiniciar.
function obtenerNombreServidor() {
  try {
    const { nombre } = JSON.parse(
      fs.readFileSync(process.env.ARCHIVO_IDENTIDAD, "utf8")
    );

    if (typeof nombre === "string" && nombre.trim()) {
      return nombre.trim();
    }
  } catch {
    // Sin nombre configurado se usa el de la PC.
  }

  return os.hostname();
}

module.exports = { obtenerNombreServidor };
