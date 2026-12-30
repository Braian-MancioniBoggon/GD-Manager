const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("selector", {
  obtenerEstado: () => ipcRenderer.invoke("selector:obtener-estado"),

  conectar: (id, codigoComparado) =>
    ipcRenderer.invoke("selector:conectar", id, codigoComparado),

  reintentar: () => ipcRenderer.invoke("selector:reintentar"),

  alCambiar: (callback) =>
    ipcRenderer.on("selector:estado", (_, estado) => callback(estado)),
});
