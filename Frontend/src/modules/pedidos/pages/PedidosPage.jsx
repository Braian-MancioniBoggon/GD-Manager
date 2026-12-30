import {
  Box,
  Button,
  ButtonGroup,
  Center,
  Flex,
  Heading,
  Spinner,
  Text,
  VStack,
} from "@chakra-ui/react";

import { useCallback, useEffect, useState } from "react";
import { FiPlus } from "react-icons/fi";

import { useUsuario } from "../../auth/context/UsuarioContext";
import { useStock } from "../../stock/context/StockContext";
import ModalCerrarPedido from "../components/ModalCerrarPedido";
import ModalPedido from "../components/ModalPedido";
import TarjetaPedido from "../components/TarjetaPedido";
import { obtenerPedidos } from "../services/pedidoService";

const FILTROS = {
  PENDIENTE: { texto: "Pendientes", vacio: "No hay pedidos pendientes." },
  RECIBIDO: { texto: "Recibidos", vacio: "Todavía no se recibió ningún pedido." },
  CANCELADO: { texto: "Cancelados", vacio: "No hay pedidos cancelados." },
};

export default function PedidosPage() {
  const { tienePermiso } = useUsuario();
  const { refrescarStock } = useStock();

  const puedeGestionar = tienePermiso("ingresar_papel");

  const [estado, setEstado] = useState("PENDIENTE");

  // { estado, pedidos } o { estado, error }: solo se
  // muestra si corresponde al filtro elegido.
  const [resultado, setResultado] = useState(null);

  // { accion: "editar" | "recibir" | "cancelar", pedido }
  const [abierto, setAbierto] = useState(null);

  const cargar = useCallback(
    () =>
      obtenerPedidos(estado)
        .then((pedidos) => ({ estado, pedidos }))
        .catch((error) => ({
          estado,
          error:
            error.response?.data?.mensaje ||
            "No se pudieron cargar los pedidos.",
        })),
    [estado]
  );

  useEffect(() => {
    let vigente = true;

    cargar().then((nuevo) => vigente && setResultado(nuevo));

    return () => {
      vigente = false;
    };
  }, [cargar]);

  const actualizar = async () => {
    setAbierto(null);
    setResultado(await cargar());
  };

  const { pedidos, error } =
    resultado?.estado === estado ? resultado : {};

  return (
    <Box p={6}>
      <Flex justify="space-between" align="center" mb={6} gap={4} wrap="wrap">
        <Heading>Pedidos de papel</Heading>

        {puedeGestionar && (
          <Button
            colorScheme="red"
            leftIcon={<FiPlus />}
            onClick={() => setAbierto({ accion: "editar" })}
          >
            Nuevo pedido
          </Button>
        )}
      </Flex>

      <ButtonGroup mb={5} size="sm">
        {Object.entries(FILTROS).map(([valor, { texto }]) => (
          <Button
            key={valor}
            variant={estado === valor ? "solid" : "ghost"}
            aria-pressed={estado === valor}
            bg={estado === valor ? "white" : undefined}
            onClick={() => setEstado(valor)}
          >
            {texto}
          </Button>
        ))}
      </ButtonGroup>

      {error && (
        <Center py={10} flexDirection="column" gap={3}>
          <Text>{error}</Text>
          <Button size="sm" onClick={actualizar}>
            Reintentar
          </Button>
        </Center>
      )}

      {!pedidos && !error && (
        <Center py={10}>
          <Spinner />
        </Center>
      )}

      {pedidos?.length === 0 && (
        <Center py={10}>
          <Text color="gray.500">{FILTROS[estado].vacio}</Text>
        </Center>
      )}

      <VStack align="stretch" spacing={4} maxW="800px">
        {pedidos?.map((pedido) => (
          <TarjetaPedido
            key={pedido._id}
            pedido={pedido}
            puedeGestionar={puedeGestionar}
            onRecibir={() => setAbierto({ accion: "recibir", pedido })}
            onEditar={() => setAbierto({ accion: "editar", pedido })}
            onCancelar={() => setAbierto({ accion: "cancelar", pedido })}
          />
        ))}
      </VStack>

      {abierto?.accion === "editar" && (
        <ModalPedido
          pedido={abierto.pedido}
          onClose={() => setAbierto(null)}
          onGuardado={actualizar}
        />
      )}

      {["recibir", "cancelar"].includes(abierto?.accion) && (
        <ModalCerrarPedido
          pedido={abierto.pedido}
          accion={abierto.accion}
          onClose={() => setAbierto(null)}
          onTerminado={() => {
            refrescarStock();
            actualizar();
          }}
        />
      )}
    </Box>
  );
}
