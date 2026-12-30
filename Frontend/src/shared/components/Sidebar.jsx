import { Box, VStack, Icon, Button, Tooltip, Divider, Image } from "@chakra-ui/react";
import {
  FiPackage, FiPlusSquare, FiArchive, FiFilePlus, FiFileMinus, FiRepeat,
  FiClipboard, FiSettings, FiUser, FiCreditCard, FiDollarSign, FiCalendar,
  FiTruck,
} from "react-icons/fi";
import { logo } from "../assets/index";
import { useUsuario } from "../../modules/auth/context/UsuarioContext";
import { CONFIGURACION, LECTURA_STOCK } from "../utils/permisos";
import { puedeCambiarServidor } from "../utils/clienteEscritorio";

export default function Sidebar({
  onDashboard, onNuevoProducto, onIngreso, onIngresoMasivo, onEgreso, onAjuste,
  onHistorial, onStock, onPedidos, onConfiguracion, onPerfil, onCaja, onCheques, onCajasAnteriores,
}) {
  const { tienePermiso } = useUsuario();

  return (
    <Box w="80px" bg="white" borderRight="1px solid" borderColor="gray.200" p={4} position="sticky" top="0" h="100vh" overflowY="auto" sx={{ scrollbarWidth: "none" }}>
      <VStack spacing={4}>
        <Tooltip label="Inicio" placement="right"><Button variant="ghost" w="100%" p={1} onClick={onDashboard}><Image src={logo} boxSize={12} objectFit="contain" /></Button></Tooltip>
        <Divider />
        {tienePermiso(...LECTURA_STOCK) && (
          <Tooltip label="Stock Papel" placement="right"><Button variant="ghost" w="100%" onClick={onStock}><Icon as={FiPackage} boxSize={5} /></Button></Tooltip>
        )}
        {tienePermiso(...LECTURA_STOCK) && (
          <Tooltip label="Pedidos de papel" placement="right"><Button variant="ghost" w="100%" aria-label="Pedidos de papel" onClick={onPedidos}><Icon as={FiTruck} boxSize={5} /></Button></Tooltip>
        )}
        {tienePermiso("ver_caja", "ver_cheques") && <Divider />}
        {tienePermiso("ver_caja") && (
          <Tooltip label="Caja" placement="right"><Button variant="ghost" w="100%" onClick={onCaja}><Icon as={FiDollarSign} boxSize={5} /></Button></Tooltip>
        )}
        {tienePermiso("ver_caja") && (
          <Tooltip label="Cajas anteriores" placement="right"><Button variant="ghost" w="100%" onClick={onCajasAnteriores}><Icon as={FiCalendar} boxSize={5} /></Button></Tooltip>
        )}
        {tienePermiso("ver_cheques") && (
          <Tooltip label="Cheques" placement="right"><Button variant="ghost" w="100%" onClick={onCheques}><Icon as={FiCreditCard} boxSize={5} /></Button></Tooltip>
        )}
        {tienePermiso("crear_producto", "ingresar_papel", "retirar_papel", "ajustar_stock", "ver_historial") && <Divider />}
        {tienePermiso("crear_producto") && (
          <Tooltip label="Nuevo Papel" placement="right"><Button variant="ghost" w="100%" onClick={onNuevoProducto}><Icon as={FiPlusSquare} boxSize={5} /></Button></Tooltip>
        )}
        {tienePermiso("ingresar_papel") && (
          <Tooltip label="Ingreso Masivo" placement="right"><Button variant="ghost" w="100%" onClick={onIngresoMasivo}><Icon as={FiArchive} boxSize={5} /></Button></Tooltip>
        )}
        {tienePermiso("ingresar_papel") && (
          <Tooltip label="Ingreso" placement="right"><Button variant="ghost" w="100%" onClick={onIngreso}><Icon as={FiFilePlus} boxSize={5} /></Button></Tooltip>
        )}
        {tienePermiso("retirar_papel") && (
          <Tooltip label="Egreso" placement="right"><Button variant="ghost" w="100%" onClick={onEgreso}><Icon as={FiFileMinus} boxSize={5} /></Button></Tooltip>
        )}
        {tienePermiso("ajustar_stock") && (
          <Tooltip label="Ajuste" placement="right"><Button variant="ghost" w="100%" onClick={onAjuste}><Icon as={FiRepeat} boxSize={5} /></Button></Tooltip>
        )}
        {tienePermiso("ver_historial") && (
          <Tooltip label="Historial" placement="right"><Button variant="ghost" w="100%" onClick={onHistorial}><Icon as={FiClipboard} boxSize={5} /></Button></Tooltip>
        )}
        <Divider />
        {(tienePermiso(...CONFIGURACION) || puedeCambiarServidor()) && (
          <Tooltip label="Configuración" placement="right"><Button variant="ghost" w="100%" onClick={onConfiguracion}><Icon as={FiSettings} boxSize={5} /></Button></Tooltip>
        )}
        <Tooltip label="Mi perfil" placement="right"><Button variant="ghost" w="100%" onClick={onPerfil}><Icon as={FiUser} boxSize={5} /></Button></Tooltip>
      </VStack>
    </Box>
  );
}