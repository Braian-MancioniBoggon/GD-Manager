const { spawn } = require("child_process");

const net = require("net");
const path = require("path");

const { apagarMongo } = require("./apagar-mongo");
const { prepararMongo } = require("./preparar-mongo");
const {
  prepararSeguridad,
  argumentosMongo,
  entornoBackend,
} = require("./seguridad");
const {
  BASE,
  PUERTO_MONGO,
  PUERTO_API,
  PUERTO_SEGURO,
  NODE,
  MONGOD,
  BACKEND,
  DATOS_MONGO,
} = require("./configuracion");

// Después de un corte de luz, MongoDB puede tardar en recuperarse.
const ESPERA_MONGO = 120000;
const ESPERA_BACKEND = 60000;
const ESPERA_CIERRE_BACKEND = 10000;
const ESPERA_CIERRE_MONGO = 30000;

// Falta Microsoft Visual C++ (DLL no encontrada).
const CODIGO_FALTA_DLL = 3221225781;

// Si la aplicación de escritorio falla, ya no hay quien lea el registro.
// Escribir en él no debe interrumpir el cierre de la base de datos.
process.stdout.on("error", () => {});
process.stderr.on("error", () => {});

let mongo = null;
let backend = null;
let cierre = null;

// ========================================
// UTILIDADES
// ========================================

const esperar = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const vive = (proceso) =>
  Boolean(proceso) &&
  proceso.pid !== undefined &&
  proceso.exitCode === null &&
  proceso.signalCode === null;

function puertoAbierto(puerto) {
  return new Promise((resolve) => {
    const socket = net.connect(puerto, "127.0.0.1");

    const terminar = (abierto) => {
      socket.destroy();
      resolve(abierto);
    };

    socket.setTimeout(1000);
    socket.once("connect", () => terminar(true));
    socket.once("timeout", () => terminar(false));
    socket.once("error", () => terminar(false));
  });
}

async function esperarSalida(proceso, ms) {
  const limite = Date.now() + ms;

  while (vive(proceso) && Date.now() < limite) {
    await esperar(100);
  }

  return !vive(proceso);
}

// ========================================
// INICIO
// ========================================

function iniciarMongo() {
  

  mongo = spawn(
    MONGOD,
    argumentosMongo(),
    { cwd: BASE, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }
  );

  mongo.stdout.on("data", (data) => console.log(`[MongoDB] ${data}`));
  mongo.stderr.on("data", (data) => console.error(`[MongoDB] ${data}`));

  mongo.on("error", (error) =>
    cerrarTodo(`No se pudo iniciar MongoDB: ${error.message}`)
  );

  mongo.on("exit", (codigo) => {
    console.log(`MongoDB finalizado. Código: ${codigo}`);

    cerrarTodo(
      codigo === CODIGO_FALTA_DLL
        ? "MongoDB necesita Microsoft Visual C++. Instalalo desde la pestaña Sistema."
        : "MongoDB se cerró inesperadamente."
    );
  });
}

function iniciarBackend() {
  backend = spawn(NODE, [path.join(BACKEND, "server.js")], {
    cwd: BACKEND,
    env: { ...process.env, ...entornoBackend() },
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe", "ipc"],
  });

  let salida = "";
  let listo = false;

  backend.stdout.on("data", (data) => {
    process.stdout.write(`[Backend] ${data}`);

    if (listo) {
      return;
    }

    salida += data;

    // Recién está activo cuando atiende peticiones y tiene la base.
    if (
      salida.includes("Servidor ejecutándose") &&
      salida.includes("MongoDB conectado")
    ) {
      listo = true;
      console.log("Stock Papel Server listo.");
    }
  });

  backend.stderr.on("data", (data) =>
    process.stderr.write(`[Backend] ${data}`)
  );

  backend.on("error", (error) =>
    cerrarTodo(`No se pudo iniciar el backend: ${error.message}`)
  );

  backend.on("exit", (codigo) => {
    console.log(`Backend finalizado. Código: ${codigo}`);
    cerrarTodo("El backend se cerró inesperadamente.");
  });

  setTimeout(() => {
    if (!listo) {
      cerrarTodo("El backend no respondió a tiempo.");
    }
  }, ESPERA_BACKEND).unref();
}

async function iniciar() {
  console.log("Datos MongoDB:", DATOS_MONGO);

  // Con el puerto ocupado, el sistema trabajaría sobre otra base
  // de datos sin que nadie lo note.
  for (const [puerto, uso] of [
    [PUERTO_MONGO, "la base de datos"],
    [PUERTO_API, "Stock Papel"],
    [PUERTO_SEGURO, "Stock Papel"],
  ]) {
    if (await puertoAbierto(puerto)) {
      await cerrarTodo(
        `El puerto ${puerto}, que necesita ${uso}, ya está en uso. ` +
          "Cerrá el otro programa (puede ser otro MongoDB instalado como servicio) y volvé a iniciar."
      );
      return;
    }
  }

  if (cierre) {
    return;
  }

  prepararSeguridad();

  console.log("Iniciando MongoDB...");
  iniciarMongo();

  const limite = Date.now() + ESPERA_MONGO;

  while (!cierre && !(await puertoAbierto(PUERTO_MONGO))) {
    if (Date.now() > limite) {
      await cerrarTodo("MongoDB no respondió a tiempo.");
      return;
    }

    await esperar(500);
  }

  if (cierre) {
    return;
  }

  await prepararMongo();

  if (cierre) {
    return;
  }

  console.log("MongoDB disponible.");
  console.log("Iniciando Backend...");
  iniciarBackend();
}

// ========================================
// CIERRE
// ========================================
// Primero el backend, para que termine lo que está guardando,
// y después MongoDB. Con un motivo, el cierre es por una falla.

function cerrarTodo(motivo) {
  cierre ??= (async () => {
    if (motivo) {
      console.error(motivo);
    } else {
      console.log("Cerrando Stock Papel Server...");
    }

    if (vive(backend)) {
      if (backend.connected) {
        backend.send("cerrar", () => {});
      }

      if (!(await esperarSalida(backend, ESPERA_CIERRE_BACKEND))) {
        backend.kill();
      }
    }

    if (vive(mongo)) {
      try {
        await apagarMongo();
      } catch (error) {
        console.error("No se pudo pedir el cierre de MongoDB:", error.message);
        mongo.kill();
      }

      if (!(await esperarSalida(mongo, ESPERA_CIERRE_MONGO))) {
        mongo.kill();
      }
    }

    process.exitCode = motivo ? 1 : 0;

    // Da tiempo a que el mensaje llegue al Log.
    setTimeout(() => process.exit(), 300);
  })();

  return cierre;
}

process.on("SIGINT", () => cerrarTodo());
process.on("SIGTERM", () => cerrarTodo());

// La aplicación de escritorio pide el cierre cerrando esta entrada.
// También ocurre si la aplicación falla, así no quedan procesos sueltos.
if (process.env.STOCK_PAPEL_CONTROLADO === "1") {
  process.stdin.on("end", () => cerrarTodo());
  process.stdin.on("error", () => cerrarTodo());
  process.stdin.resume();
}

iniciar().catch((error) => cerrarTodo(error.message));
