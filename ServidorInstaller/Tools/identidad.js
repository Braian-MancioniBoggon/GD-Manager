const fs = require("fs");
const os = require("os");
const path = require("path");

const { IDENTIDAD } = require("./configuracion");

const LARGO_MAXIMO = 40;

function leerNombre() {
  try {
    return JSON.parse(fs.readFileSync(IDENTIDAD, "utf8")).nombre || os.hostname();
  } catch {
    return os.hostname();
  }
}

function guardarNombre(valor) {
  const nombre =
    typeof valor === "string"
      ? valor.replace(/[\p{C}\s]+/gu, " ").trim()
      : "";

  if (!nombre || nombre.length > LARGO_MAXIMO) {
    return {
      ok: false,
      mensaje: `El nombre debe tener entre 1 y ${LARGO_MAXIMO} caracteres.`,
    };
  }

  try {
    fs.mkdirSync(path.dirname(IDENTIDAD), { recursive: true });
    fs.writeFileSync(`${IDENTIDAD}.tmp`, JSON.stringify({ nombre }));
    fs.renameSync(`${IDENTIDAD}.tmp`, IDENTIDAD);
  } catch (error) {
    return {
      ok: false,
      mensaje: `No se pudo guardar el nombre: ${error.message}`,
    };
  }

  return { ok: true, nombre };
}

module.exports = { leerNombre, guardarNombre };
