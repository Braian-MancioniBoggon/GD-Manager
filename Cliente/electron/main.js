const {
  app,
  BrowserWindow,
  ipcMain,
  session,
} = require("electron");

const path = require("path");

const { escucharServidores } = require("./discovery");
const {
  leerConocidos,
  guardarConocido,
  guardarAutoconectar,
} = require("./conocidos");
const { huellaDe, codigoDe, comprobarServidor } = require("./confianza");

const ICONO = path.join(__dirname, "../assets/icon.ico");

const ARCHIVO = () =>
  path.join(app.getPath("userData"), "servidor.json");

// Los servidores se anuncian cada 2 segundos: en este tiempo
// aparecen todos los que estén encendidos.
const ESPERA_BUSQUEDA = 3000;

const ESPERA_REENCUENTRO = 8000;

let mainWindow = null;
let selector = null;

// Servidor de cada ventana. Al cambiar de servidor
// conviven dos: la anterior y la que se está cargando.
const conexiones = new WeakMap();

const servidorActual = () =>
  mainWindow ? conexiones.get(mainWindow.webContents) : null;

// Huellas de los servidores elegidos desde que se abrió la aplicación.
// Las ventanas solo aceptan sus certificados.
const aceptadas = new Set();

// =====================================================
// BÚSQUEDA
// =====================================================

const encontrados = new Map();

let fase = "buscando";
let aviso = "";

// Al abrir la aplicación puede conectarse sin preguntar. Al cambiar
// de servidor, o si falló la conexión, siempre se elige a mano.
let automatico = true;
let detenerBusqueda = null;
let temporizador = null;

const claveDe = (servidor) => servidor.huella || servidor.url;

function obtenerEstado() {
  const { ultimo, servidores } = leerConocidos(ARCHIVO());
  const actual = servidorActual();

  const lista = [...encontrados.values()].map((servidor) => {
    const conocido =
      !servidor.huella ||
      servidores.some(({ huella }) => huella === servidor.huella);

    return {
      id: claveDe(servidor),
      nombre: servidor.nombre,
      ip: servidor.ip,
      codigo: servidor.huella && codigoDe(servidor.huella),
      disponible: servidor.disponible,
      conocido,
      ultimo: Boolean(servidor.huella) && servidor.huella === ultimo,
      conectado: Boolean(actual) && claveDe(servidor) === claveDe(actual),
      // Otro equipo usando el nombre de un servidor de confianza.
      repiteNombre:
        !conocido &&
        servidores.some(
          ({ nombre }) =>
            nombre.toLowerCase() === servidor.nombre.toLowerCase()
        ),
    };
  });

  lista.sort(
    (a, b) =>
      b.ultimo - a.ultimo ||
      b.conocido - a.conocido ||
      a.nombre.localeCompare(b.nombre, "es")
  );

  return { fase, aviso, servidores: lista };
}

function actualizarSelector() {
  selector?.webContents.send("selector:estado", obtenerEstado());
}

function programarDecision() {
  temporizador ??= setTimeout(() => {
    temporizador = null;
    decidir();
  }, ESPERA_BUSQUEDA);
}

function agregar(servidor) {
  const clave = claveDe(servidor);

  if (!selector || encontrados.has(clave)) {
    return;
  }

  encontrados.set(clave, servidor);

  const { ultimo, autoconectar } = leerConocidos(ARCHIVO());

  if (
    automatico &&
    autoconectar &&
    servidor.huella &&
    servidor.huella === ultimo
  ) {
    conectar(clave);
    return;
  }

  if (fase === "vacio") {
    fase = "buscando";
    programarDecision();
  }

  actualizarSelector();
}

// Con un solo servidor disponible, y ya conocido, no hay nada que preguntar.
function decidir() {
  if (!selector || fase !== "buscando") {
    return;
  }

  const { servidores } = obtenerEstado();
  const disponibles = servidores.filter(({ disponible }) => disponible);

  if (
    automatico &&
    disponibles.length === 1 &&
    disponibles[0].conocido
  ) {
    conectar(disponibles[0].id);
    return;
  }

  fase = servidores.length ? "lista" : "vacio";
  actualizarSelector();
}

function terminarBusqueda() {
  clearTimeout(temporizador);
  temporizador = null;
  detenerBusqueda?.();
  detenerBusqueda = null;
}

function iniciarBusqueda(mensaje = "") {
  terminarBusqueda();
  encontrados.clear();
  fase = "buscando";
  aviso = mensaje;
  actualizarSelector();

  const { servidores } = leerConocidos(ARCHIVO());

  const comprobar = async (servidor) => {
    // Sin huella: un backend de desarrollo, o un servidor
    // anterior que todavía no usa conexión cifrada.
    if (!servidor.huella) {
      agregar({
        ...servidor,
        nombre: app.isPackaged ? "Servidor desactualizado" : "Desarrollo",
        disponible: !app.isPackaged,
      });
      return true;
    }

    const respuesta = await comprobarServidor(servidor.url, servidor.huella);

    if (respuesta) {
      agregar({ ...servidor, ...respuesta, disponible: true });
    }

    return Boolean(respuesta);
  };

  // Los conocidos se prueban también en su última dirección,
  // por si la red no deja pasar los anuncios.
  servidores.forEach(comprobar);

  detenerBusqueda = escucharServidores(
    comprobar,
    new Set(servidores.map(({ huella }) => huella))
  );

  programarDecision();
}

// =====================================================
// VENTANA PARA ELEGIR SERVIDOR
// =====================================================

function abrirSelector(mensaje) {
  if (selector) {
    selector.focus();
  } else {
    selector = new BrowserWindow({
      width: 460,
      height: 560,
      resizable: false,
      maximizable: false,
      autoHideMenuBar: true,
      title: "Stock Papel",
      icon: ICONO,
      backgroundColor: "#111827",
      webPreferences: {
        preload: path.join(__dirname, "selector", "preload.js"),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    bloquearNavegacion(selector);

    selector.on("closed", () => {
      selector = null;
      terminarBusqueda();
    });

    selector.loadFile(path.join(__dirname, "selector", "index.html"));
  }

  iniciarBusqueda(mensaje);
}

// Solo la ventana de selección puede elegir un servidor.
const desdeSelector = (evento) =>
  Boolean(selector) && evento.sender === selector.webContents;

ipcMain.handle("selector:obtener-estado", (evento) =>
  desdeSelector(evento) ? obtenerEstado() : null
);

ipcMain.handle("selector:reintentar", (evento) => {
  if (desdeSelector(evento) && fase !== "conectando") {
    iniciarBusqueda();
  }
});

ipcMain.handle("selector:conectar", (evento, id, codigoComparado) => {
  if (!desdeSelector(evento) || fase === "conectando") {
    return;
  }

  const servidor = obtenerEstado().servidores.find(
    (candidato) => candidato.id === id
  );

  if (
    servidor?.disponible &&
    (servidor.conocido || codigoComparado === true)
  ) {
    conectar(id);
  }
});

// =====================================================
// VENTANA PRINCIPAL
// =====================================================

// Las ventanas solo muestran Stock Papel.
function bloquearNavegacion(ventana) {
  ventana.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  ventana.webContents.on("will-navigate", (evento, destino) => {
    if (
      URL.parse(destino)?.origin !==
      URL.parse(ventana.webContents.getURL())?.origin
    ) {
      evento.preventDefault();
    }
  });
}

function crearVentanaPrincipal(nombre) {
  const ventana = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    title: `Stock Papel - ${nombre}`,
    icon: ICONO,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  bloquearNavegacion(ventana);

  // El título muestra a qué servidor está conectada.
  ventana.on("page-title-updated", (evento) => evento.preventDefault());

  ventana.on("closed", () => {
    if (mainWindow === ventana) {
      mainWindow = null;
    }
  });

  return ventana;
}

async function conectar(id) {
  const servidor = encontrados.get(id);

  // Al cambiar de servidor, la ventana anterior sigue abierta
  // hasta que la nueva esté lista.
  const anterior = mainWindow;
  if (anterior && id === claveDe(servidorActual())) {
    selector.close();
    anterior.focus();
    return;
  }

  terminarBusqueda();
  fase = "conectando";
  aviso = "";
  actualizarSelector();

  if (servidor.huella) {
    aceptadas.add(servidor.huella);
  }

  const nueva = crearVentanaPrincipal(servidor.nombre);
  conexiones.set(nueva.webContents, servidor);
  let error = null;

  try {
    await nueva.loadURL(servidor.url);
  } catch (fallo) {
    error = fallo;
    console.error("Error cargando la interfaz:", fallo.message);
  }

  fase = "lista";

  // Falló, o se cerró la ventana de selección mientras conectaba.
  if (error || !selector) {
    if (!nueva.isDestroyed()) {
      nueva.destroy();
    }

    if (selector) {
      automatico = false;
      abrirSelector(`No se pudo conectar con "${servidor.nombre}".`);
    }

    return;
  }

  mainWindow = nueva;

  // La interfaz pudo haberlo reencontrado en otra dirección.
  if (servidor.huella) {
    guardarConocido(ARCHIVO(), servidorActual());
  }

  nueva.show();

  if (anterior && !anterior.isDestroyed()) {
    anterior.destroy();
  }

  selector.close();
}

// =====================================================
// AJUSTES DESDE LA INTERFAZ
// =====================================================

const desdePrincipal = (evento) =>
  Boolean(mainWindow) && evento.sender === mainWindow.webContents;

ipcMain.handle("servidor:obtener-ajustes", (evento) =>
  desdePrincipal(evento)
    ? {
        nombre: servidorActual().nombre,
        ip: servidorActual().ip,
        autoconectar: leerConocidos(ARCHIVO()).autoconectar,
      }
    : null
);

ipcMain.handle(
  "servidor:guardar-autoconectar",
  (evento, autoconectar) =>
    desdePrincipal(evento) &&
    typeof autoconectar === "boolean" &&
    guardarAutoconectar(ARCHIVO(), autoconectar)
);

ipcMain.handle("servidor:cambiar", (evento) => {
  if (desdePrincipal(evento) && fase !== "conectando") {
    automatico = false;
    abrirSelector();
  }
});

// =====================================================
// REENCONTRAR EL SERVIDOR
// =====================================================
//
// Lo pide la interfaz ya abierta cuando pierde la conexión. Solo sirve
// el mismo servidor, aunque haya cambiado de dirección.
//
// =====================================================

async function reencontrarServidor(ventana) {
  const servidor = conexiones.get(ventana);

  if (
    !servidor?.huella ||
    (await comprobarServidor(servidor.url, servidor.huella))
  ) {
    return servidor;
  }

  const nuevo = await new Promise((resolve) => {
    const detener = escucharServidores(async (candidato) => {
      if (
        candidato.huella !== servidor.huella ||
        !(await comprobarServidor(candidato.url, candidato.huella))
      ) {
        return false;
      }

      terminar(candidato);
      return true;
    }, new Set([servidor.huella]));

    const limite = setTimeout(() => terminar(null), ESPERA_REENCUENTRO);

    function terminar(resultado) {
      clearTimeout(limite);
      detener();
      resolve(resultado);
    }
  });

  if (!nuevo) {
    return null;
  }

  const actualizado = { ...servidor, ...nuevo };

  conexiones.set(ventana, actualizado);

  // Mientras se buscaba pudo haberse elegido otro servidor.
  if (mainWindow?.webContents === ventana) {
    guardarConocido(ARCHIVO(), actualizado);
  }

  return actualizado;
}

ipcMain.handle("buscar-servidor", (evento) =>
  conexiones.has(evento.sender)
    ? reencontrarServidor(evento.sender)
    : null
);

// =====================================================
// ELECTRON
// =====================================================

app.whenReady().then(() => {
  // -2: rechazar. No se consulta a Windows, porque el
  // certificado es propio del servidor.
  session.defaultSession.setCertificateVerifyProc((peticion, responder) => {
    let coincide = false;

    try {
      coincide = aceptadas.has(huellaDe(peticion.certificate.data));
    } catch {}

    responder(coincide ? 0 : -2);
  });

  abrirSelector();
});

app.on("window-all-closed", () => {
  app.quit();
});
