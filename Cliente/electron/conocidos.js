const fs = require("fs");

const { esHuella, limpiarNombre } = require("./confianza");

// Servidores cuyo código ya se comparó en esta PC.
//
// {
//   ultimo: huella,
//   autoconectar: true si entra al último sin preguntar,
//   servidores: [{ huella, nombre, ip, puerto, url }]
// }

const VACIO = { ultimo: null, autoconectar: false, servidores: [] };

function leerConocidos(archivo) {
  try {
    const datos = JSON.parse(fs.readFileSync(archivo, "utf8"));

    // Hasta la versión anterior se guardaba un solo servidor.
    const lista = Array.isArray(datos.servidores)
      ? datos.servidores
      : [datos];

    const servidores = lista
      .filter((servidor) => esHuella(servidor?.huella))
      .map((servidor) => ({
        ...servidor,
        nombre: limpiarNombre(servidor.nombre),
      }));

    return {
      ultimo: datos.ultimo ?? servidores[0]?.huella ?? null,
      autoconectar: datos.autoconectar === true,
      servidores,
    };
  } catch {
    return VACIO;
  }
}

function guardar(archivo, datos) {
  try {
    fs.writeFileSync(`${archivo}.tmp`, JSON.stringify(datos, null, 2));
    fs.renameSync(`${archivo}.tmp`, archivo);
  } catch (error) {
    console.log("No se pudo guardar el servidor:", error.message);
    return false;
  }

  return true;
}

function guardarConocido(archivo, { huella, nombre, ip, puerto, url }) {
  const datos = leerConocidos(archivo);

  return guardar(archivo, {
    ...datos,
    ultimo: huella,
    servidores: [
      { huella, nombre, ip, puerto, url },
      ...datos.servidores.filter((servidor) => servidor.huella !== huella),
    ],
  });
}

function guardarAutoconectar(archivo, autoconectar) {
  return guardar(archivo, { ...leerConocidos(archivo), autoconectar });
}

module.exports = { leerConocidos, guardarConocido, guardarAutoconectar };
