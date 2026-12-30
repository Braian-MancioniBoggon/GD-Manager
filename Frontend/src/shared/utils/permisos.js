// Quien mueve o edita papel necesita ver el stock para elegirlo.
// Debe coincidir con LECTURA_STOCK en Backend/middlewares/autorizacion.js.
export const LECTURA_STOCK = [
  "ver_stock",
  "ingresar_papel",
  "retirar_papel",
  "ajustar_stock",
  "crear_producto",
  "editar_producto",
  "desactivar_producto",
];

export const GESTION_PAPELES = [
  "editar_producto",
  "desactivar_producto",
];

export const CONFIGURACION = [
  ...GESTION_PAPELES,
  "administrar_usuarios",
  "administrar_roles",
];
