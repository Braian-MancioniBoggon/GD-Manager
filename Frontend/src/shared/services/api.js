import axios from "axios";
import {
  EVENTO_SESION_VENCIDA,
  borrarSesion,
  obtenerToken,
} from "../utils/sesion";


// =====================================================
// SERVIDOR ACTUAL
// =====================================================

let servidorActual = null;

let buscandoServidor = null;


// =====================================================
// UBICAR SERVIDOR
// =====================================================
//
// Cliente de escritorio: Electron lo busca en la red.
//
// Navegador: es el mismo que entregó la página
// (en desarrollo, Vite reenvía /api al backend).
//
// =====================================================

async function ubicarServidor() {

  if (window.stockPapel) {

    return window.stockPapel
      .buscarServidor();

  }

  return {
    url: window.location.origin,
  };

}


// =====================================================
// OBTENER SERVIDOR
// =====================================================

async function obtenerServidor() {

  // Si ya lo tenemos, lo usamos
  if (servidorActual) {

    return servidorActual;

  }


  // Evitar búsquedas simultáneas
  if (!buscandoServidor) {

    buscandoServidor =
      ubicarServidor()
        .finally(() => {

          buscandoServidor = null;

        });

  }

  servidorActual =
    await buscandoServidor;

  return servidorActual;

}


// =====================================================
// BUSCAR NUEVO SERVIDOR
// =====================================================

async function redescubrirServidor() {

  servidorActual = null;

  const servidor =
    await ubicarServidor();

  servidorActual =
    servidor;

  return servidor;

}


// =====================================================
// AXIOS
// =====================================================

const api = axios.create({

  timeout: 10000,

});


// =====================================================
// REQUEST
// =====================================================

api.interceptors.request.use(
  async (config) => {

    const servidor =
      await obtenerServidor();

    if (!servidor) {

      return Promise.reject(
        new Error(
          "No se encontró el servidor Stock Papel."
        )
      );

    }

    config.baseURL =
      `${servidor.url}/api`;


    // -------------------------------------------------
    // SESIÓN
    // -------------------------------------------------

    const token =
      obtenerToken();

    if (
      token &&
      !config.headers.Authorization
    ) {

      config.headers.Authorization =
        `Bearer ${token}`;

    }

    return config;

  }
);


// =====================================================
// RESPONSE
// =====================================================

// Las pantallas muestran error.response.data.mensaje. Se completa
// para que también avisen cuando el servidor no respondió.

function rechazarSinRespuesta(
  error,
  mensaje
) {

  error.response = {
    data: {
      mensaje,
    },
  };

  return Promise.reject(
    error
  );

}

api.interceptors.response.use(

  (response) => {

    return response;

  },

  async (error) => {

    // El servidor respondió: no es un problema de conexión.

    if (error.response) {

      // Sesión vencida o cerrada. Se compara el token para que una
      // respuesta demorada no cierre una sesión iniciada después.

      const token =
        obtenerToken();

      if (
        error.response.status === 401 &&
        token &&
        error.config?.headers?.Authorization ===
          `Bearer ${token}`
      ) {

        borrarSesion();

        window.dispatchEvent(
          new Event(
            EVENTO_SESION_VENCIDA
          )
        );

      }

      return Promise.reject(
        error
      );

    }

    const config =
      error.config;

    // La petición no llegó a salir.

    if (!config) {

      return rechazarSinRespuesta(
        error,
        "No se encontró el servidor Stock Papel."
      );

    }

    // Una consulta se puede repetir sin riesgo. Una operación no:
    // el servidor pudo haberla registrado aunque la respuesta
    // no haya llegado, y repetirla la duplicaría.

    const sePuedeRepetir =
      config.method === "get" ||
      config.reintentable === true;

    if (
      !config._servidorRedescubierto
    ) {

      try {

        console.log(
          "Servidor desconectado. Buscando nuevamente..."
        );

        // También ante una operación, para que
        // la próxima petición encuentre el servidor.

        const servidor =
          await redescubrirServidor();


        if (
          servidor &&
          sePuedeRepetir
        ) {

          console.log(
            "Nuevo servidor encontrado:",
            servidor.url
          );

          config._servidorRedescubierto =
            true;

          config.baseURL =
            `${servidor.url}/api`;


          return api.request(
            config
          );

        }

      } catch (errorBusqueda) {

        console.log(
          "No se pudo redescubrir el servidor:",
          errorBusqueda.message
        );

      }

    }

    return rechazarSinRespuesta(
      error,
      sePuedeRepetir
        ? "No hubo respuesta del servidor. Intentá nuevamente."
        : "No hubo respuesta del servidor. La operación pudo haberse registrado: verificalo antes de volver a cargarla."
    );

  }
);


export default api;