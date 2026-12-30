import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { useToast } from "@chakra-ui/react";

import {
  cerrarSesion,
  obtenerMiPerfil,
} from "../services/usuarioService";

import {
  EVENTO_SESION_VENCIDA,
  borrarSesion,
  guardarSesion,
  guardarUsuario,
  leerSesion,
  obtenerToken,
} from "../../../shared/utils/sesion";

const UsuarioContext = createContext(null);

export const useUsuario = () => useContext(UsuarioContext);

export default function UsuarioProvider({ children }) {
  const toast = useToast();

  const [usuarioActual, setUsuarioActual] = useState(leerSesion);

  const actualizarUsuarioActual = useCallback((usuario) => {
    guardarUsuario(usuario);
    setUsuarioActual(usuario);
  }, []);

  const login = useCallback(({ token, usuario }) => {
    guardarSesion(token, usuario);
    setUsuarioActual(usuario);
  }, []);

  const logout = useCallback(() => {
    const token = obtenerToken();

    borrarSesion();
    setUsuarioActual(null);

    if (token) {
      // Si no hay conexión, la sesión vence sola en el servidor.
      cerrarSesion(token).catch(() => {});
    }
  }, []);

  // Al abrir la aplicación se comprueba la sesión guardada
  // y se actualizan los permisos.
  useEffect(() => {
    const token = obtenerToken();

    if (!token) return;

    obtenerMiPerfil()
      .then((usuario) => {
        if (obtenerToken() === token) {
          actualizarUsuarioActual(usuario);
        }
      })
      .catch((error) => {
        console.error("No se pudo comprobar la sesión:", error);
      });
  }, [actualizarUsuarioActual]);

  useEffect(() => {
    const alVencer = () => {
      setUsuarioActual(null);

      toast({
        id: EVENTO_SESION_VENCIDA,
        title: "La sesión venció",
        description: "Volvé a iniciar sesión para continuar.",
        status: "warning",
        duration: 6000,
        isClosable: true,
      });
    };

    // Otra pestaña inició o cerró sesión: esta debe mostrar
    // el mismo usuario con el que se envían las operaciones.
    const alCambiarOtraPestana = () => {
      setUsuarioActual(leerSesion());
    };

    window.addEventListener(EVENTO_SESION_VENCIDA, alVencer);
    window.addEventListener("storage", alCambiarOtraPestana);

    return () => {
      window.removeEventListener(EVENTO_SESION_VENCIDA, alVencer);
      window.removeEventListener("storage", alCambiarOtraPestana);
    };
  }, [toast]);

  const value = useMemo(() => {
    const permisos = usuarioActual?.permisosEfectivos || [];

    // Solo decide qué se muestra: el servidor controla cada operación.
    // Con varios permisos, alcanza con tener uno.
    const tienePermiso = (...buscados) =>
      buscados.some((permiso) => permisos.includes(permiso));

    return {
      usuarioActual,
      login,
      logout,
      setUsuarioActual,
      actualizarUsuarioActual,
      tienePermiso,
      esAdministrador: tienePermiso("administrar_usuarios"),
    };
  }, [usuarioActual, login, logout, actualizarUsuarioActual]);

  return (
    <UsuarioContext.Provider value={value}>
      {children}
    </UsuarioContext.Provider>
  );
}
