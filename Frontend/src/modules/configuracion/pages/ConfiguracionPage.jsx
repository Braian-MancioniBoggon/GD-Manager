import {
  Flex,
  Box,
} from "@chakra-ui/react";

import {
  useState,
} from "react";

import SidebarConfiguracion
from "../components/SidebarConfiguracion";

import PapelesPage
from "../components/papeles/PapelesPage";

import UsuariosPage
from "./UsuariosPage";

import RolesPage
from "./RolesPage";

import ServidorPage
from "./ServidorPage";

import { useUsuario }
from "../../auth/context/UsuarioContext";

import { GESTION_PAPELES }
from "../../../shared/utils/permisos";

import { puedeCambiarServidor }
from "../../../shared/utils/clienteEscritorio";

export default function ConfiguracionPage(){

  const { tienePermiso } = useUsuario();

  const vistas = [
    tienePermiso(...GESTION_PAPELES) && "papeles",
    tienePermiso("administrar_usuarios") && "usuarios",
    tienePermiso("administrar_roles") && "roles",
    puedeCambiarServidor() && "servidor",
  ].filter(Boolean);

  const [
    vistaElegida,
    setVista,
  ]=useState(null);

  // Los permisos pueden cambiar con la pantalla abierta.
  const vista =
    vistas.includes(vistaElegida)
      ? vistaElegida
      : vistas[0];

  return(

    <Flex
      h="100vh"
    >

      <SidebarConfiguracion
        vistas={vistas}
        vista={vista}

        setVista={setVista}

      />

      <Box
        flex={1}
        overflow="auto"
        bg="gray.100"
      >

        {

          vista==="papeles"

          &&

          <PapelesPage/>

        }

        {

          vista==="usuarios"

          &&

          <UsuariosPage/>

        }

        {

          vista==="roles"

          &&

          <RolesPage/>

        }

        {

          vista==="servidor"

          &&

          <ServidorPage/>

        }

      </Box>

    </Flex>

  );

}