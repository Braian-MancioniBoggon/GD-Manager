const { spawnSync } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const { crearCertificado } = require("./certificado");
const {
  DATOS,
  DATOS_MONGO,
  HOST_MONGO,
  IDENTIDAD,
  PUERTO_API,
  PUERTO_MONGO,
  PUERTO_SEGURO,
  REPLICA,
  RESPALDOS,
  SEGURIDAD,
} = require("./configuracion");

// Cada servidor genera sus propias claves la primera vez que inicia.
const CLAVE_MONGO = path.join(SEGURIDAD, "mongo.key");
const CREDENCIALES = path.join(SEGURIDAD, "credenciales.json");
const HERRAMIENTAS = path.join(SEGURIDAD, "herramientas.yaml");
const TLS_CLAVE = path.join(SEGURIDAD, "servidor.key");
const TLS_CERTIFICADO = path.join(SEGURIDAD, "servidor.crt");

// Copia sin nada secreto, para instalar en los navegadores.
const CERTIFICADO_PUBLICO = path.join(DATOS, "certificado-stock-papel.crt");

// ========================================
// ACCESO A LAS CARPETAS
// ========================================
// Solo el usuario de Windows que ejecuta el servidor,
// los administradores y el sistema.

// Con la ruta completa: otros programas, como Git,
// pueden agregar comandos con el mismo nombre.
const deWindows = (programa) =>
  path.join(process.env.SystemRoot || "C:\\Windows", "System32", programa);

function restringir(carpeta) {
  if (process.platform !== "win32") {
    return true;
  }

  const usuario = spawnSync(
    deWindows("whoami.exe"),
    ["/user", "/fo", "csv", "/nh"],
    { encoding: "utf8", windowsHide: true }
  ).stdout?.match(/S-1-[\d-]+/)?.[0];

  if (!usuario) {
    return false;
  }

  const permisos = [usuario, "S-1-5-32-544", "S-1-5-18"].flatMap((sid) => [
    "/grant:r",
    `*${sid}:(OI)(CI)F`,
  ]);

  return (
    spawnSync(deWindows("icacls.exe"), [carpeta, "/inheritance:r", ...permisos], {
      windowsHide: true,
    }).status === 0
  );
}

// ========================================
// CLAVES
// ========================================

// Se escribe aparte y se renombra: un corte de luz
// no puede dejar un archivo de claves a medias.
function guardar(archivo, contenido) {
  fs.writeFileSync(`${archivo}.tmp`, contenido);
  fs.renameSync(`${archivo}.tmp`, archivo);
}

function crearSiFalta(archivo, crear) {
  if (!fs.existsSync(archivo)) {
    guardar(archivo, crear());
  }
}

const uri = ({ usuario, password }, base = "") =>
  `mongodb://${usuario}:${password}@${HOST_MONGO}:${PUERTO_MONGO}/${base}` +
  "?authSource=admin&directConnection=true";

function leerCredenciales() {
  return JSON.parse(fs.readFileSync(CREDENCIALES, "utf8"));
}

function prepararSeguridad() {
  for (const carpeta of [SEGURIDAD, DATOS_MONGO, RESPALDOS]) {
    const nueva = !fs.existsSync(carpeta);

    fs.mkdirSync(carpeta, { recursive: true });

    if (!restringir(carpeta)) {
      if (carpeta === SEGURIDAD) {
        if (nueva) {
          fs.rmdirSync(carpeta);
        }

        throw new Error(
          `No se pudo proteger la carpeta ${carpeta}. Iniciá Stock Papel Server con el usuario de Windows que lo instaló.`
        );
      }

      console.warn(`Aviso: no se pudo restringir el acceso a ${carpeta}`);
    }
  }

  crearSiFalta(CLAVE_MONGO, () => crypto.randomBytes(512).toString("base64"));

  crearSiFalta(CREDENCIALES, () => {
    const credencial = (usuario) => ({
      usuario,
      password: crypto.randomBytes(32).toString("hex"),
    });

    return JSON.stringify(
      {
        administracion: credencial("stock-papel-admin"),
        aplicacion: credencial("stock-papel-app"),
      },
      null,
      2
    );
  });

  // mongodump y mongorestore leen la contraseña de este archivo,
  // para que no quede a la vista en la línea de comandos.
  guardar(
    HERRAMIENTAS,
    `uri: "${uri(leerCredenciales().administracion)}"\n`
  );

  if (!fs.existsSync(TLS_CLAVE) || !fs.existsSync(TLS_CERTIFICADO)) {
    const { clave, certificado } = crearCertificado();

    guardar(TLS_CLAVE, clave);
    guardar(TLS_CERTIFICADO, certificado);
  }

  fs.copyFileSync(TLS_CERTIFICADO, CERTIFICADO_PUBLICO);
}

// ========================================
// CONFIGURACIÓN DE LOS PROGRAMAS
// ========================================

const argumentosMongo = () => [
  "--dbpath", DATOS_MONGO,
  "--bind_ip", HOST_MONGO,
  "--port", String(PUERTO_MONGO),
  "--replSet", REPLICA,
  "--oplogSize", "512",
  "--keyFile", CLAVE_MONGO,
];

// El backend recibe su configuración al iniciar:
// el instalador no incluye ningún archivo .env.
const entornoBackend = () => ({
  PORT: String(PUERTO_API),
  PUERTO_SEGURO: String(PUERTO_SEGURO),
  TLS_CLAVE,
  TLS_CERTIFICADO,
  ARCHIVO_IDENTIDAD: IDENTIDAD,
  MONGO_URI: uri(leerCredenciales().aplicacion, "stock-papel"),
});

// ========================================
// CÓDIGO DEL SERVIDOR
// ========================================
// Resume la huella del certificado. El cliente de escritorio muestra
// el mismo código al conectarse por primera vez.

function obtenerCodigo() {
  try {
    return new crypto.X509Certificate(fs.readFileSync(TLS_CERTIFICADO))
      .fingerprint256.replaceAll(":", "")
      .slice(0, 20)
      .match(/.{4}/g)
      .join("-");
  } catch {
    return null;
  }
}

module.exports = {
  HERRAMIENTAS,
  prepararSeguridad,
  leerCredenciales,
  uriMongo: uri,
  argumentosMongo,
  entornoBackend,
  obtenerCodigo,
};
