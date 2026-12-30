const {
  contextBridge,
  ipcRenderer,
} = require("electron");

contextBridge.exposeInMainWorld(
  "stockPapel",
  {

    buscarServidor: () =>
      ipcRenderer.invoke(
        "buscar-servidor"
      ),

    obtenerAjustesServidor: () =>
      ipcRenderer.invoke(
        "servidor:obtener-ajustes"
      ),

    guardarAutoconectar: (autoconectar) =>
      ipcRenderer.invoke(
        "servidor:guardar-autoconectar",
        autoconectar
      ),

    cambiarServidor: () =>
      ipcRenderer.invoke(
        "servidor:cambiar"
      ),

  }
);