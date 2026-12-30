const { Rol } = require("../models/Usuario");

function obtenerPermisosEfectivos(usuario, rol) {
  // Un rol desactivado no otorga permisos.
  const permisosRol =
    rol && rol.activo !== false ? rol.permisos || [] : [];

  const permisos = new Set([
    ...permisosRol,
    ...(usuario.permisosOtorgados || []),
  ]);

  (usuario.permisosRevocados || []).forEach((permiso) => {
    permisos.delete(permiso);
  });

  return [...permisos];
}

// Si recibe varios permisos, alcanza con tener uno de ellos.
// Para exigir más de uno, se encadenan varios requierePermiso.
function requierePermiso(...permisos) {
  return async (req, res, next) => {
    try {
      if (!req.usuario) {
        return res.status(401).json({
          mensaje: "Usuario no autenticado",
        });
      }

      if (!req.permisosEfectivos) {
        const rol = await Rol.findById(req.usuario.rol);

        req.permisosEfectivos = obtenerPermisosEfectivos(
          req.usuario,
          rol
        );
      }

      const autorizado = permisos.some((permiso) =>
        req.permisosEfectivos.includes(permiso)
      );

      if (!autorizado) {
        return res.status(403).json({
          mensaje: "No tenés permiso para realizar esta acción",
        });
      }
    } catch (error) {
      console.error("Error de autorización:", error);

      return res.status(500).json({
        mensaje: "Error al comprobar permisos",
      });
    }

    next();
  };
}

// Quien mueve o edita papel necesita ver el stock para elegirlo.
const LECTURA_STOCK = [
  "ver_stock",
  "ingresar_papel",
  "retirar_papel",
  "ajustar_stock",
  "crear_producto",
  "editar_producto",
  "desactivar_producto",
];

module.exports = requierePermiso;
module.exports.obtenerPermisosEfectivos = obtenerPermisosEfectivos;
module.exports.LECTURA_STOCK = LECTURA_STOCK;
