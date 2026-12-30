const Usuario = require("../models/Usuario");
const { Rol } = require("../models/Usuario");
const {
  obtenerPermisosEfectivos,
} = require("../middlewares/autorizacion");

// Administrador pleno: gestiona usuarios y roles. Puede otorgar cualquier
// permiso, incluso uno que no tenga (por ejemplo, uno recién agregado).
function esAdministradorPleno(permisos) {
  return (
    permisos.includes("administrar_usuarios") &&
    permisos.includes("administrar_roles")
  );
}

// El resto solo gestiona permisos que también tiene.
function puedeGestionar(permisosPropios, permisos) {
  return (
    esAdministradorPleno(permisosPropios) ||
    permisos.every((permiso) => permisosPropios.includes(permiso))
  );
}

// Permisos que tendría el usuario con el rol activo. Evita que alguien
// tome la cuenta de un administrador mientras su rol está desactivado.
function permisosPotenciales(usuario, rol) {
  return obtenerPermisosEfectivos(usuario, {
    permisos: rol?.permisos || [],
    activo: true,
  });
}

// Indica si un cambio todavía no guardado dejaría al sistema
// sin ningún administrador pleno activo.
async function dejaSinAdministrador({ usuario, rol }) {
  const [usuarios, roles] = await Promise.all([
    Usuario.find().select("-password"),
    Rol.find(),
  ]);

  const hayAdministrador = (listaUsuarios, listaRoles) =>
    listaUsuarios.some((item) => {
      const rolDelUsuario = listaRoles.find(
        (candidato) => String(candidato._id) === String(item.rol)
      );

      return (
        item.activo &&
        esAdministradorPleno(
          obtenerPermisosEfectivos(item, rolDelUsuario)
        )
      );
    });

  const conCambio = (lista, cambiado) =>
    cambiado
      ? lista.map((item) =>
          String(item._id) === String(cambiado._id) ? cambiado : item
        )
      : lista;

  return (
    hayAdministrador(usuarios, roles) &&
    !hayAdministrador(
      conCambio(usuarios, usuario),
      conCambio(roles, rol)
    )
  );
}

module.exports = {
  puedeGestionar,
  permisosPotenciales,
  dejaSinAdministrador,
};
