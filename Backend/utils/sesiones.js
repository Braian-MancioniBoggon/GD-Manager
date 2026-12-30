const crypto = require("crypto");

const Sesion = require("../models/Sesion");

// Alcanza para una jornada: al día siguiente hay que volver a entrar.
const DURACION_MS = 12 * 60 * 60 * 1000;

function calcularHash(token) {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
}

async function crearSesion(usuarioId) {
  const token = crypto.randomBytes(32).toString("hex");

  await Sesion.create({
    tokenHash: calcularHash(token),
    usuario: usuarioId,
    expiraEn: new Date(Date.now() + DURACION_MS),
  });

  return token;
}

// MongoDB puede demorar en borrar las vencidas: la fecha se controla acá.
function buscarSesion(token) {
  return Sesion.findOne({
    tokenHash: calcularHash(token),
    expiraEn: { $gt: new Date() },
  });
}

function cerrarSesion(sesionId) {
  return Sesion.deleteOne({ _id: sesionId });
}

// Cierra las sesiones de un usuario, salvo la indicada.
function cerrarSesionesDe(usuarioId, exceptoId = null) {
  const filtro = { usuario: usuarioId };

  if (exceptoId) {
    filtro._id = { $ne: exceptoId };
  }

  return Sesion.deleteMany(filtro);
}

module.exports = {
  crearSesion,
  buscarSesion,
  cerrarSesion,
  cerrarSesionesDe,
};
