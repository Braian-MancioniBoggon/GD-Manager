const Usuario = require("../models/Usuario");
const { buscarSesion } = require("../utils/sesiones");

// Exige una sesión iniciada con contraseña:
//   Authorization: Bearer <token>
module.exports = async (req, res, next) => {
  try {
    const [, token] =
      /^Bearer ([0-9a-f]{64})$/.exec(
        req.headers.authorization || ""
      ) || [];

    if (!token) {
      return res.status(401).json({
        mensaje: "Iniciá sesión para continuar",
      });
    }

    const sesion = await buscarSesion(token);

    if (!sesion) {
      return res.status(401).json({
        mensaje: "La sesión venció. Volvé a iniciar sesión",
      });
    }

    // Se consulta en cada pedido: desactivar un usuario
    // o cambiar sus permisos tiene efecto inmediato.
    const usuario = await Usuario.findOne({
      _id: sesion.usuario,
      activo: true,
    }).select("-password");

    if (!usuario) {
      return res.status(401).json({
        mensaje: "Usuario no encontrado o inactivo",
      });
    }

    req.sesion = sesion;
    req.usuario = usuario;
  } catch (error) {
    console.error("Error en autenticación:", error);

    // No es un 401: una falla de la base no debe cerrar la sesión.
    return res.status(500).json({
      mensaje: "No se pudo comprobar la sesión",
    });
  }

  next();
};
