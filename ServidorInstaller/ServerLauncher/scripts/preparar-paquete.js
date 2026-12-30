// Arma lo que el instalador va a incluir, siempre a partir del código
// vigente del repositorio. Se ejecuta solo con "npm run dist"; con
// "npm start" (--desarrollo) actualiza el backend sin exigir el resto.

const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const DESARROLLO = process.argv.includes("--desarrollo");

const REPO = path.resolve(__dirname, "../../..");
const INSTALADOR = path.join(REPO, "ServidorInstaller");
const ORIGEN = path.join(REPO, "Backend");
const DESTINO = path.join(INSTALADOR, "Backend");
const FRONTEND = path.join(REPO, "Frontend");
const INTERFAZ = path.join(INSTALADOR, "Frontend", "dist", "index.html");

const NODE_MINIMO = [20, 19];

function fallar(mensaje) {
  console.error(`\nNo se pudo preparar el paquete.\n${mensaje}\n`);
  process.exit(1);
}

// ========================================
// PROGRAMAS QUE NO ESTÁN EN EL REPOSITORIO
// ========================================

function comprobarProgramas() {
  const faltan = [
    ["Node/node.exe", "Node.js para Windows x64, versión LTS"],
    ["Mongodb/bin/mongod.exe", "MongoDB Community Server, la misma versión que ya usa el servidor"],
    ["Mongodb/bin/mongodump.exe", "MongoDB Database Tools"],
    ["Mongodb/bin/mongorestore.exe", "MongoDB Database Tools"],
    ["Tools/vc_redist.x64.exe", "Microsoft Visual C++ Redistributable x64"],
  ].filter(([ruta]) => !fs.existsSync(path.join(INSTALADOR, ruta)));

  if (faltan.length) {
    const detalle = faltan
      .map(([ruta, que]) => `  - ServidorInstaller/${ruta}  (${que})`)
      .join("\n");

    if (!DESARROLLO) {
      fallar(`Faltan estos archivos:\n${detalle}`);
    }

    console.warn(`Faltan archivos para que el servidor funcione:\n${detalle}`);
    return;
  }

  const { stdout } = spawnSync(
    path.join(INSTALADOR, "Node", "node.exe"),
    ["--version"],
    { encoding: "utf8" }
  );

  const [mayor, menor] = String(stdout).replace("v", "").split(".").map(Number);

  if (
    !(mayor > NODE_MINIMO[0] ||
      (mayor === NODE_MINIMO[0] && menor >= NODE_MINIMO[1]))
  ) {
    fallar(
      `ServidorInstaller/Node/node.exe debe ser la versión ${NODE_MINIMO.join(".")} o posterior.`
    );
  }
}

// ========================================
// BACKEND
// ========================================

const seIncluye = (nombre) =>
  nombre !== "node_modules" &&
  !nombre.startsWith(".") &&
  !/\.(back|bak|log)$/i.test(nombre);

// Solo las dependencias de producción, en la versión del lockfile.
function dependencias() {
  const { packages } = JSON.parse(
    fs.readFileSync(path.join(ORIGEN, "package-lock.json"), "utf8")
  );

  return Object.entries(packages).filter(([ruta, paquete]) => {
    if (!ruta || paquete.dev) {
      return false;
    }

    const instalado = path.join(ORIGEN, ruta, "package.json");

    if (!fs.existsSync(instalado)) {
      if (paquete.optional) {
        return false;
      }

      fallar(`Falta ${ruta}. Ejecutá "npm ci" en la carpeta Backend.`);
    }

    if (JSON.parse(fs.readFileSync(instalado, "utf8")).version !== paquete.version) {
      fallar(`${ruta} no coincide con el lockfile. Ejecutá "npm ci" en la carpeta Backend.`);
    }

    return true;
  });
}

function copiarBackend() {
  const paquetes = dependencias();

  fs.mkdirSync(DESTINO, { recursive: true });

  // Se vacía para que no queden archivos viejos. Los .env locales
  // no se tocan, y electron-builder los deja fuera del instalador.
  for (const nombre of fs.readdirSync(DESTINO)) {
    if (!nombre.startsWith(".env")) {
      fs.rmSync(path.join(DESTINO, nombre), { recursive: true, force: true });
    }
  }

  fs.cpSync(ORIGEN, DESTINO, {
    recursive: true,
    filter: (ruta) => ruta === ORIGEN || seIncluye(path.basename(ruta)),
  });

  for (const [ruta] of paquetes) {
    const origen = path.join(ORIGEN, ruta);

    fs.cpSync(origen, path.join(DESTINO, ruta), {
      recursive: true,
      // Las dependencias anidadas tienen su propia entrada en el lockfile.
      filter: (archivo) => archivo !== path.join(origen, "node_modules"),
    });
  }

  console.log(`Backend copiado con ${paquetes.length} dependencias.`);
}

// ========================================
// INTERFAZ
// ========================================

function compilarInterfaz() {
  if (DESARROLLO && fs.existsSync(INTERFAZ)) {
    return;
  }

  const vite = path.join(FRONTEND, "node_modules", "vite", "bin", "vite.js");

  if (!fs.existsSync(vite)) {
    const mensaje = 'Ejecutá "npm ci" en la carpeta Frontend.';

    if (!DESARROLLO) {
      fallar(mensaje);
    }

    console.warn(`La interfaz no está compilada. ${mensaje}`);
    return;
  }

  const { status } = spawnSync(process.execPath, [vite, "build"], {
    cwd: FRONTEND,
    stdio: "inherit",
  });

  if (status !== 0 || !fs.existsSync(INTERFAZ)) {
    fallar("La interfaz no se pudo compilar.");
  }
}

comprobarProgramas();
copiarBackend();
compilarInterfaz();

console.log("Paquete preparado.");
