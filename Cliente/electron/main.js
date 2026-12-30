const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  session,
} = require("electron");

const path = require("path");
const fs = require("fs");
const {
  buscarServidor,
} = require("./discovery");

const {
  esHuella,
  huellaDe,
  codigoDe,
  comprobarServidor,
} = require("./confianza");

let mainWindow = null;

const CONFIG_FILE = () =>
  path.join(
    app.getPath("userData"),
    "servidor.json"
  );


// =====================================================
// CREAR VENTANA
// =====================================================

function createWindow() {

  mainWindow = new BrowserWindow({

    width: 1400,
    height: 900,

    minWidth: 1000,
    minHeight: 700,

    autoHideMenuBar: true,

    icon: path.join(
      __dirname,
      "../assets/icon.ico"
    ),

    webPreferences: {

      preload: path.join(
        __dirname,
        "preload.js"
      ),

      contextIsolation: true,

      nodeIntegration: false,

    },

  });


  // La ventana solo muestra Stock Papel.

  mainWindow.webContents.setWindowOpenHandler(
    () => ({
      action: "deny"
    })
  );

  mainWindow.webContents.on(
    "will-navigate",
    (event, destino) => {

      if (
        URL.parse(destino)?.origin !==
        URL.parse(mainWindow.webContents.getURL())?.origin
      ) {
        event.preventDefault();
      }

    }
  );


  mainWindow.on(
    "closed",
    () => {

      mainWindow = null;

    }
  );

}


// =====================================================
// LEER CONFIGURACIÓN
// =====================================================

function obtenerConfiguracion() {

  try {

    if (
      !fs.existsSync(
        CONFIG_FILE()
      )
    ) {

      return null;

    }


    const contenido =
      fs.readFileSync(
        CONFIG_FILE(),
        "utf8"
      );


    return JSON.parse(
      contenido
    );

  } catch (error) {

    console.log(
      "No se pudo leer configuración:",
      error.message
    );

    return null;

  }

}


// =====================================================
// GUARDAR CONFIGURACIÓN
// =====================================================

function guardarConfiguracion(
  servidor
) {

  try {

    fs.writeFileSync(

      CONFIG_FILE(),

      JSON.stringify(
        servidor,
        null,
        2
      ),

      "utf8"

    );


    console.log(
      "Servidor guardado:",
      servidor.url
    );

  } catch (error) {

    console.log(
      "No se pudo guardar servidor:",
      error.message
    );

  }

}


// =====================================================
// SERVIDOR DE CONFIANZA
// =====================================================

// Huella del certificado del único servidor al que
// se conecta esta aplicación.
let huellaConfiada = null;

function confiarEn(
  servidor
) {

  huellaConfiada =
    servidor.huella;

  guardarConfiguracion(
    servidor
  );

}

async function preguntarConfianza(
  servidor,
  cambio
) {

  const { response } =
    await dialog.showMessageBox({
      type: cambio
        ? "warning"
        : "question",

      title: "Stock Papel",

      message: cambio
        ? "El servidor no es el que esta PC conocía."
        : "¿Es este tu servidor Stock Papel?",

      detail:
        `Código: ${codigoDe(servidor.huella)}\n` +
        `Dirección: ${servidor.ip}\n\n` +
        "Comparalo con el código que muestra Stock Papel Server en la PC del servidor. " +
        "Si no coincide, no te conectes: otro equipo de la red puede estar haciéndose pasar por él." +
        (cambio
          ? "\n\nEs normal que cambie solo si se reinstaló el servidor en otra PC."
          : ""),

      buttons: [
        "No conectar",
        "El código coincide"
      ],

      defaultId: 0,
      cancelId: 0,
    });

  return response === 1;

}


// =====================================================
// BUSCAR SERVIDOR
// =====================================================
//
// "interactivo" es false cuando lo pide la interfaz ya abierta:
// en ese caso solo sirve el servidor de confianza.
//
// Devuelve { servidor, motivo }.
//
// =====================================================

async function obtenerServidor(
  interactivo
) {

  const configuracion =
    obtenerConfiguracion();

  const huella =
    esHuella(configuracion?.huella)
      ? configuracion.huella
      : null;

  huellaConfiada =
    huella;


  // ---------------------------------------------------
  // 1. INTENTAR ÚLTIMO SERVIDOR
  // ---------------------------------------------------

  if (
    huella &&
    await comprobarServidor(
      configuracion.url,
      huella
    )
  ) {

    return {
      servidor: configuracion
    };

  }


  // ---------------------------------------------------
  // 2. BUSCAR POR UDP
  // ---------------------------------------------------

  const {
    servidor,
    rechazados,
  } =
    await buscarServidor(
      async (candidato) => {

        // Backend de desarrollo, sin cifrar.
        if (!candidato.huella) {
          return !app.isPackaged && !huella;
        }

        return (
          (!huella || candidato.huella === huella) &&
          await comprobarServidor(
            candidato.url,
            candidato.huella
          )
        );

      }
    );

  if (
    servidor &&
    (huella || !servidor.huella)
  ) {

    // La dirección cambió, pero es el mismo servidor.
    if (huella) {
      confiarEn(servidor);
    }

    return { servidor };

  }


  // ---------------------------------------------------
  // 3. SERVIDOR DESCONOCIDO: DECIDE EL USUARIO
  // ---------------------------------------------------

  let desconocido =
    servidor;

  for (const candidato of rechazados) {

    if (
      !desconocido &&
      candidato.huella &&
      await comprobarServidor(
        candidato.url,
        candidato.huella
      )
    ) {
      desconocido =
        candidato;
    }

  }

  if (
    desconocido &&
    interactivo
  ) {

    if (
      await preguntarConfianza(
        desconocido,
        Boolean(huella)
      )
    ) {

      confiarEn(desconocido);

      return {
        servidor: desconocido
      };

    }

    return {
      motivo:
        "No se confirmó el código del servidor encontrado."
    };

  }

  if (
    rechazados.some(
      (candidato) => !candidato.huella
    )
  ) {

    return {
      motivo:
        "El servidor encontrado no usa conexión cifrada. Actualizá Stock Papel Server."
    };

  }

  return {};

}


// =====================================================
// CONECTAR AL SERVIDOR
// =====================================================

async function conectarServidor() {

  console.log(
    "Buscando Stock Papel Server..."
  );


  const {
    servidor,
    motivo,
  } =
    await obtenerServidor(true);


  if (!servidor) {

    console.error(
      "No fue posible encontrar Stock Papel Server."
    );


    await dialog.showMessageBox({

      type: "error",

      title: "Stock Papel",

      message:
        "No se encontró el servidor Stock Papel.",

      detail:
        motivo ||
        "Verificá que Stock Papel Server esté iniciado y que ambas computadoras estén conectadas a la misma red.",

      buttons: [
        "Reintentar",
        "Cerrar"
      ],

      defaultId: 0,

      cancelId: 1,

    }).then(
      async (resultado) => {

        if (
          resultado.response === 0
        ) {

          await conectarServidor();

        } else {

          app.quit();

        }

      }
    );


    return;

  }


  console.log(
    "Cargando frontend:",
    servidor.url
  );


  try {

    await mainWindow.loadURL(
      servidor.url
    );


    console.log(
      "✓ Frontend cargado correctamente."
    );

  } catch (error) {

    console.error(
      "Error cargando frontend:",
      error.message
    );


    await dialog.showMessageBox({

      type: "error",

      title: "Stock Papel",

      message:
        "No se pudo cargar el sistema.",

      detail:
        `Servidor encontrado en ${servidor.url}, pero no fue posible cargar el frontend.`,

      buttons: [
        "Cerrar"
      ],

    });


    app.quit();

  }

}


// =====================================================
// IPC
// =====================================================

ipcMain.handle(
  "buscar-servidor",
  async () => {

    const { servidor } =
      await obtenerServidor(false);

    return servidor || null;

  }
);


// =====================================================
// ELECTRON
// =====================================================

app.whenReady().then(
  async () => {

    // -2: rechazar. No se consulta a Windows, porque el
    // certificado es propio del servidor.

    session.defaultSession.setCertificateVerifyProc(
      (peticion, responder) => {

        let coincide = false;

        try {
          coincide =
            huellaConfiada !== null &&
            huellaDe(peticion.certificate.data) === huellaConfiada;
        } catch {}

        responder(
          coincide
            ? 0
            : -2
        );

      }
    );

    createWindow();

    await conectarServidor();


    app.on(
      "activate",
      () => {

        if (
          BrowserWindow
            .getAllWindows()
            .length === 0
        ) {

          createWindow();

        }

      }
    );

  }
);


// =====================================================
// CIERRE
// =====================================================

app.on(
  "window-all-closed",
  () => {

    if (
      process.platform !== "darwin"
    ) {

      app.quit();

    }

  }
);