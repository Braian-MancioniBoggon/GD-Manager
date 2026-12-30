const bcrypt = require("bcrypt");

const Usuario =
require("../models/Usuario");

const {
Rol,
permisosDisponibles,
} =
require("../models/Usuario");

const {
obtenerPermisosEfectivos,
} =
require("../middlewares/autorizacion");

const {
crearSesion,
cerrarSesion,
cerrarSesionesDe,
} =
require("../utils/sesiones");

const {
registrarIntento,
olvidarIntentos,
descontarIntento,
} =
require("../utils/limiteIntentos");

const {
puedeGestionar,
permisosPotenciales,
dejaSinAdministrador,
} =
require("../utils/privilegios");

const INTENTOS_POR_USUARIO = 5;
const INTENTOS_POR_EQUIPO = 30;

const LARGO_MINIMO_PASSWORD = 6;

const SIN_ADMINISTRADOR =
"El sistema debe conservar al menos un administrador activo que gestione usuarios y roles";

// =====================================================
// UTILIDADES
// =====================================================

function respuestaUsuario(
usuario,
permisosEfectivos = []
) {

const respuesta =
usuario.toObject();

delete respuesta.password;

respuesta.permisosEfectivos =
permisosEfectivos;

return respuesta;

}

// Los datos llegan del navegador: sin este control, un objeto
// en lugar de un texto se interpreta como operador de MongoDB.
function esTexto(valor) {
  return (
    typeof valor === "string" &&
    valor.trim() !== ""
  );
}

// bcrypt ignora lo que pase de 72 bytes.
function errorDePassword(password) {
  if (
    typeof password !== "string" ||
    password.length < LARGO_MINIMO_PASSWORD ||
    Buffer.byteLength(password) > 72
  ) {
    return `La contraseña debe tener entre ${LARGO_MINIMO_PASSWORD} y 72 caracteres`;
  }

  return null;
}

function sonPermisosValidos(permisos) {
  return (
    permisos === undefined ||
    (Array.isArray(permisos) &&
      permisos.every((permiso) =>
        permisosDisponibles.includes(permiso)
      ))
  );
}

// Errores comunes a crear y editar usuarios.
function errorDeDatos({
  nombre,
  rol,
  permisosOtorgados,
  permisosRevocados,
}) {
  if (nombre !== undefined && !esTexto(nombre)) {
    return "El nombre no es válido";
  }

  if (rol !== undefined && !esTexto(rol)) {
    return "El rol seleccionado no existe";
  }

  if (
    !sonPermisosValidos(permisosOtorgados) ||
    !sonPermisosValidos(permisosRevocados)
  ) {
    return "Los permisos indicados no son válidos";
  }

  return null;
}

function responder(res, estado, mensaje) {
  return res.status(estado).json({ mensaje });
}

async function obtenerRolUsuario(usuario) {

  return await Rol.findById(
    usuario.rol
  );

}

// =====================================================
// OBTENER USUARIOS
// =====================================================

exports.obtenerUsuarios =
async (
req,
res
) => {

try {

const usuarios =
  await Usuario.find()
    .select("-password")
    .populate(
      "rol",
      "nombre descripcion permisos activo"
    )
    .sort({
      nombre: 1,
    });

const usuariosConPermisos =
  await Promise.all(
    usuarios.map(
      async (usuario) => {

        const rol =
          await obtenerRolUsuario(
            usuario
          );

        const permisosEfectivos =
          obtenerPermisosEfectivos(
            usuario,
            rol
          );

        return {
          ...usuario.toObject(),
          permisosEfectivos,
        };

      }
    )
  );

res.json(
  usuariosConPermisos
);

} catch (error) {

res.status(500).json({
  mensaje:
    error.message,
});

}

};

// =====================================================
// OBTENER USUARIOS LOGIN
// =====================================================

// exports.obtenerUsuariosLogin = async (req, res) => {
//   try {
//     const usuarios = await Usuario.find({
//       activo: true,
//     })
//       .select("_id nombre color avatar")
//       .sort({
//         nombre: 1,
//       });
// 
//     res.json(usuarios);
// 
//   } catch (error) {
// 
//     res.status(500).json({
//       mensaje: error.message,
//     });
// 
//   }
// };

// =====================================================
// CREAR USUARIO
// =====================================================

exports.crearUsuario =
async (
req,
res
) => {

try {

const {
  nombre,
  password,
  color,
  avatar,
  rol,
  permisosOtorgados,
  permisosRevocados,
} = req.body;

if (
  !nombre ||
  !password
) {

  return res.status(400).json({
    mensaje:
      "Nombre y contraseña son obligatorios",
  });

}

const errorDatos =
  errorDeDatos(req.body) ||
  errorDePassword(password);

if (errorDatos) {
  return responder(res, 400, errorDatos);
}

const nombreNormalizado =
  nombre.trim();

const existe =
  await Usuario.findOne({
    nombre:
      nombreNormalizado,
  });

if (existe) {

  return res.status(400).json({
    mensaje:
      "Ya existe un usuario con ese nombre",
  });

}

const rolUsuario =
  await Rol.findOne({
    nombre:
      rol ||
      "guillotinista",
    activo: true,
  });

if (!rolUsuario) {

  return res.status(400).json({
    mensaje:
      "El rol seleccionado no existe",
  });

}

const passwordHash =
  await bcrypt.hash(
    password,
    10
  );

const nuevo =
  new Usuario({

    nombre:
      nombreNormalizado,

    password:
      passwordHash,

    color:
      color ||
      "#E20A19",

    avatar:
      avatar ||
      "logo",

    rol:
      rolUsuario._id,

    permisosOtorgados:
      permisosOtorgados || [],

    permisosRevocados:
      permisosRevocados || [],

  });

const permisosEfectivos =
  obtenerPermisosEfectivos(
    nuevo,
    rolUsuario
  );

if (
  !puedeGestionar(
    req.permisosEfectivos,
    permisosEfectivos
  )
) {
  return responder(
    res,
    403,
    "No podés otorgar permisos que no tenés"
  );
}

await nuevo.save();

res.json(
  respuestaUsuario(
    nuevo,
    permisosEfectivos
  )
);

} catch (error) {

res.status(500).json({
  mensaje:
    error.message,
});

}

};

// =====================================================
// LOGIN
// =====================================================

exports.login =
async (
req,
res
) => {

try {

const {
  nombre,
  password,
} = req.body || {};

if (
  !esTexto(nombre) ||
  typeof password !== "string"
) {
  return responder(
    res,
    400,
    "Ingresá usuario y contraseña"
  );
}

const claveEquipo =
  `equipo|${req.ip}`;

const claveUsuario =
  `usuario|${req.ip}|${nombre.trim().toLowerCase()}`;

const espera =
  registrarIntento(
    claveEquipo,
    INTENTOS_POR_EQUIPO
  ) ||
  registrarIntento(
    claveUsuario,
    INTENTOS_POR_USUARIO
  );

if (espera) {
  return responder(
    res,
    429,
    `Demasiados intentos. Probá de nuevo en ${espera} min.`
  );
}

const usuario =
  await Usuario.findOne({
    nombre:
      nombre.trim(),
    activo: true,
  });

if (!usuario) {
  return responder(
    res,
    401,
    "Usuario o contraseña incorrectos"
  );
}

const coincide =
  await bcrypt.compare(
    password,
    usuario.password
  );

if (!coincide) {

  return res.status(401).json({
    mensaje:
      "Usuario o contraseña incorrectos",
  });

}

olvidarIntentos(claveUsuario);
descontarIntento(claveEquipo);

usuario.ultimoIngreso =
  new Date();

await usuario.save();

const rol =
  await obtenerRolUsuario(
    usuario
  );

const permisosEfectivos =
  obtenerPermisosEfectivos(
    usuario,
    rol
  );

const token =
  await crearSesion(
    usuario._id
  );

res.json({
  token,
  usuario:
    respuestaUsuario(
      usuario,
      permisosEfectivos
    ),
});

} catch (error) {

res.status(500).json({
  mensaje:
    error.message,
});

}
};

// =====================================================
// CERRAR SESIÓN
// =====================================================

exports.logout = async (req, res) => {
  try {
    await cerrarSesion(req.sesion._id);

    res.json({
      mensaje: "Sesión cerrada",
    });
  } catch (error) {
    res.status(500).json({
      mensaje: error.message,
    });
  }
};

// =====================================================
// MI PERFIL
// =====================================================

exports.obtenerMiPerfil = async (req, res) => {
  try {
    const rol = await obtenerRolUsuario(req.usuario);

    res.json(
      respuestaUsuario(
        req.usuario,
        obtenerPermisosEfectivos(req.usuario, rol)
      )
    );
  } catch (error) {
    res.status(500).json({
      mensaje: error.message,
    });
  }
};

exports.obtenerUsuariosLogin = async (
  req,
  res
) => {
  try {

    const usuarios =
      await Usuario.find({
        activo: true,
      })
        .select(
          "_id nombre color avatar"
        )
        .sort({
          nombre: 1,
        });

    res.json(usuarios);

  } catch (error) {

    res.status(500).json({
      mensaje: error.message,
    });

  }
};

// =====================================================
// EDITAR MI PERFIL
// =====================================================

exports.editarMiPerfil =
async (
req,
res
) => {

try {

const {
  nombre,
  color,
  avatar,
} = req.body;

if (
  nombre !== undefined &&
  !esTexto(nombre)
) {
  return responder(
    res,
    400,
    "El nombre no es válido"
  );
}

const usuario =
  await Usuario.findById(
    req.usuario._id
  );

if (!usuario) {

  return res.status(404).json({
    mensaje:
      "Usuario no encontrado",
  });

}

if (nombre) {

  const nombreNormalizado =
    nombre.trim();

  const existe =
    await Usuario.findOne({
      nombre:
        nombreNormalizado,

      _id: {
        $ne:
          usuario._id,
      },
    });

  if (existe) {

    return res.status(400).json({
      mensaje:
        "Ese nombre ya está en uso",
    });

  }

  usuario.nombre =
    nombreNormalizado;

}

if (
  color !== undefined
) {

  usuario.color =
    color;

}

if (
  avatar !== undefined
) {

  usuario.avatar =
    avatar;

}

await usuario.save();

const rol =
  await obtenerRolUsuario(
    usuario
  );

const permisosEfectivos =
  obtenerPermisosEfectivos(
    usuario,
    rol
  );

res.json(
  respuestaUsuario(
    usuario,
    permisosEfectivos
  )
);

} catch (error) {

res.status(500).json({
  mensaje:
    error.message,
});

}

};

// =====================================================
// CAMBIAR MI CONTRASEÑA
// =====================================================

exports.cambiarMiPassword =
async (
req,
res
) => {

try {

const {
  passwordActual,
  nuevaPassword,
} = req.body;

if (
  !passwordActual ||
  !nuevaPassword
) {

  return res.status(400).json({
    mensaje:
      "Debés completar ambas contraseñas",
  });

}

const errorPassword =
  errorDePassword(nuevaPassword);

if (
  errorPassword ||
  typeof passwordActual !== "string"
) {
  return responder(
    res,
    400,
    errorPassword ||
      "La contraseña actual es incorrecta"
  );
}

const claveIntentos =
  `password|${req.usuario._id}`;

const espera =
  registrarIntento(
    claveIntentos,
    INTENTOS_POR_USUARIO
  );

if (espera) {
  return responder(
    res,
    429,
    `Demasiados intentos. Probá de nuevo en ${espera} min.`
  );
}

const usuario =
  await Usuario.findById(
    req.usuario._id
  );

if (!usuario) {

  return res.status(404).json({
    mensaje:
      "Usuario no encontrado",
  });

}

const coincide =
  await bcrypt.compare(
    passwordActual,
    usuario.password
  );

if (!coincide) {

  return res.status(400).json({
    mensaje:
      "La contraseña actual es incorrecta",
  });

}

usuario.password =
  await bcrypt.hash(
    nuevaPassword,
    10
  );

await usuario.save();

olvidarIntentos(claveIntentos);

// Si alguien más conocía la contraseña, pierde el acceso.
await cerrarSesionesDe(
  usuario._id,
  req.sesion._id
);

res.json({
  mensaje:
    "Contraseña actualizada correctamente",
});

} catch (error) {

res.status(500).json({
  mensaje:
    error.message,
});

}

};

// =====================================================
// EDITAR USUARIO - ADMIN
// =====================================================

exports.editarUsuario =
async (
req,
res
) => {

try {

const {
  nombre,
  color,
  avatar,
  rol,
  permisosOtorgados,
  permisosRevocados,
  password,
} = req.body;

const errorDatos =
  errorDeDatos(req.body) ||
  (password
    ? errorDePassword(password)
    : null);

if (errorDatos) {
  return responder(res, 400, errorDatos);
}

const usuario =
  await Usuario.findById(
    req.params.id
  );

if (!usuario) {
  return res.status(404).json({
    mensaje:
      "Usuario no encontrado",
  });
}

// Cambiar la contraseña de alguien permite entrar como esa persona.
if (
  !puedeGestionar(
    req.permisosEfectivos,
    permisosPotenciales(
      usuario,
      await obtenerRolUsuario(usuario)
    )
  )
) {
  return responder(
    res,
    403,
    "No podés modificar a un usuario con más permisos que vos"
  );
}

if (nombre) {

  const nombreNormalizado =
    nombre.trim();

  const existe =
    await Usuario.findOne({
      nombre:
        nombreNormalizado,

      _id: {
        $ne:
          usuario._id,
      },
    });

  if (existe) {

    return res.status(400).json({
      mensaje:
        "Ese nombre ya está en uso",
    });

  }

  usuario.nombre =
    nombreNormalizado;

}

if (
  color !== undefined
) {

  usuario.color =
    color;

}

if (
  avatar !== undefined
) {

  usuario.avatar =
    avatar;

}

if (rol) {

  const rolExiste =
    await Rol.findOne({
      nombre: rol,
      activo: true,
    });

  if (!rolExiste) {

    return res.status(400).json({
      mensaje:
        "El rol seleccionado no existe",
    });

  }

  usuario.rol =
    rolExiste._id;

}

if (
  permisosOtorgados !==
  undefined
) {

  usuario.permisosOtorgados =
    permisosOtorgados;

}

if (
  permisosRevocados !==
  undefined
) {

  usuario.permisosRevocados =
    permisosRevocados;

}

if (password) {

  usuario.password =
    await bcrypt.hash(
      password,
      10
    );

}

const rolUsuario =
  await obtenerRolUsuario(
    usuario
  );

if (
  !puedeGestionar(
    req.permisosEfectivos,
    permisosPotenciales(
      usuario,
      rolUsuario
    )
  )
) {
  return responder(
    res,
    403,
    "No podés otorgar permisos que no tenés"
  );
}

if (
  await dejaSinAdministrador({ usuario })
) {
  return responder(
    res,
    409,
    SIN_ADMINISTRADOR
  );
}

await usuario.save();

if (password) {
  const esPropio =
    String(usuario._id) ===
    String(req.usuario._id);

  await cerrarSesionesDe(
    usuario._id,
    esPropio ? req.sesion._id : null
  );
}

const permisosEfectivos =
  obtenerPermisosEfectivos(
    usuario,
    rolUsuario
  );

res.json(
  respuestaUsuario(
    usuario,
    permisosEfectivos
  )
);

} catch (error) {

res.status(500).json({
  mensaje:
    error.message,
});

}

};

// =====================================================
// ACTIVAR / DESACTIVAR USUARIO
// =====================================================

exports.cambiarEstadoUsuario =
async (
req,
res
) => {

try {

const usuario =
  await Usuario.findById(
    req.params.id
  );

if (!usuario) {

  return res.status(404).json({
    mensaje:
      "Usuario no encontrado",
  });

}

if (
  usuario._id.toString() ===
  req.usuario._id.toString()
) {

  return res.status(400).json({
    mensaje:
      "No podés desactivar tu propio usuario",
  });

}

if (
  !puedeGestionar(
    req.permisosEfectivos,
    permisosPotenciales(
      usuario,
      await obtenerRolUsuario(usuario)
    )
  )
) {
  return responder(
    res,
    403,
    "No podés modificar a un usuario con más permisos que vos"
  );
}

usuario.activo =
  !usuario.activo;

if (
  await dejaSinAdministrador({ usuario })
) {
  return responder(
    res,
    409,
    SIN_ADMINISTRADOR
  );
}

await usuario.save();

if (!usuario.activo) {
  await cerrarSesionesDe(usuario._id);
}

res.json({
  mensaje:
    usuario.activo
      ? "Usuario activado"
      : "Usuario desactivado",

  activo:
    usuario.activo,
});

} catch (error) {

res.status(500).json({
  mensaje:
    error.message,
});

}

};

// =====================================================
// OBTENER PERMISOS
// =====================================================

exports.obtenerPermisos =
async (
req,
res
) => {

res.json(
permisosDisponibles
);

};

// =====================================================
// OBTENER ROLES
// =====================================================

exports.obtenerRoles =
async (
req,
res
) => {

try {

const roles =
  await Rol.find({}).sort({
    nombre: 1,
  });

res.json(
  roles
);

} catch (error) {

res.status(500).json({
  mensaje:
    error.message,
});

}

};

exports.obtenerRol =
async (
  req,
  res
) => {

  try {

    const rol =
      await Rol.findById(
        req.params.id
      );

    if (!rol) {

      return res.status(404).json({
        mensaje:
          "Rol no encontrado",
      });

    }

    res.json(rol);

  } catch (error) {

    res.status(500).json({
      mensaje:
        error.message,
    });

  }

};

// =====================================================
// CREAR ROL
// =====================================================

exports.crearRol =
async (
req,
res
) => {

try {

const {
  nombre,
  descripcion,
  permisos,
} = req.body;

if (!nombre) {

  return res.status(400).json({
    mensaje:
      "El nombre del rol es obligatorio",
  });

}

if (
  !esTexto(nombre) ||
  !sonPermisosValidos(permisos)
) {
  return responder(
    res,
    400,
    "Los datos del rol no son válidos"
  );
}

if (
  !puedeGestionar(
    req.permisosEfectivos,
    permisos || []
  )
) {
  return responder(
    res,
    403,
    "No podés otorgar permisos que no tenés"
  );
}

const existe =
  await Rol.findOne({
    nombre:
      nombre.trim(),
  });

if (existe) {

  return res.status(400).json({
    mensaje:
      "Ya existe un rol con ese nombre",
  });

}

const nuevo =
  new Rol({

    nombre:
      nombre.trim(),

    descripcion:
      descripcion ||
      "",

    permisos:
      permisos || [],

  });

await nuevo.save();

res.json(
  nuevo
);

} catch (error) {

res.status(500).json({
  mensaje:
    error.message,
});

}

};

// =====================================================
// EDITAR ROL
// =====================================================

exports.editarRol =
async (
req,
res
) => {

try {

const {
  nombre,
  descripcion,
  permisos,
} = req.body;

if (
  (nombre !== undefined && !esTexto(nombre)) ||
  !sonPermisosValidos(permisos)
) {
  return responder(
    res,
    400,
    "Los datos del rol no son válidos"
  );
}

const rol =
  await Rol.findById(
    req.params.id
  );

if (!rol) {
  return res.status(404).json({
    mensaje:
      "Rol no encontrado",
  });
}

if (
  !puedeGestionar(
    req.permisosEfectivos,
    [
      ...rol.permisos,
      ...(permisos || []),
    ]
  )
) {
  return responder(
    res,
    403,
    "No podés modificar un rol ni otorgar permisos que superen los tuyos"
  );
}

if (nombre) {

  const existe =
    await Rol.findOne({
      nombre:
        nombre.trim(),

      _id: {
        $ne:
          rol._id,
      },
    });

  if (existe) {

    return res.status(400).json({
      mensaje:
        "Ya existe un rol con ese nombre",
    });

  }

  rol.nombre =
    nombre.trim();

}

if (
  descripcion !==
  undefined
) {

  rol.descripcion =
    descripcion;

}

if (
  permisos !==
  undefined
) {

  rol.permisos =
    permisos;

}

if (
  await dejaSinAdministrador({ rol })
) {
  return responder(
    res,
    409,
    SIN_ADMINISTRADOR
  );
}

await rol.save();

res.json(
  rol
);

} catch (error) {

res.status(500).json({
  mensaje:
    error.message,
});

}

};

// =====================================================
// ACTIVAR / DESACTIVAR ROL
// =====================================================

exports.cambiarEstadoRol =
async (
req,
res
) => {

try {

const rol =
  await Rol.findById(
    req.params.id
  );

if (!rol) {

  return res.status(404).json({
    mensaje:
      "Rol no encontrado",
  });

}

if (
  !puedeGestionar(
    req.permisosEfectivos,
    rol.permisos
  )
) {
  return responder(
    res,
    403,
    "No podés modificar un rol con más permisos que vos"
  );
}

rol.activo =
  !rol.activo;

if (
  await dejaSinAdministrador({ rol })
) {
  return responder(
    res,
    409,
    SIN_ADMINISTRADOR
  );
}

await rol.save();


res.json({

  mensaje:
    rol.activo
      ? "Rol activado"
      : "Rol desactivado",

  activo:
    rol.activo,

});


} catch(error) {

res.status(500).json({

  mensaje:
    error.message,

});

}

};