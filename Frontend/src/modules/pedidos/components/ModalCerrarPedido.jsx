import {
  Button,
  ListItem,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Text,
  UnorderedList,
  useToast,
} from "@chakra-ui/react";

import { useState } from "react";

import { cancelarPedido, recibirPedido } from "../services/pedidoService";
import { describirPapel, formatearHojas } from "../utils/papel";

const ACCIONES = {
  recibir: {
    titulo: "¿Llegó este pedido?",
    detalle: "Estas hojas se van a sumar al stock:",
    boton: "Sí, sumar al stock",
    color: "green",
    listo: "Pedido recibido: las hojas ya están en el stock",
    ejecutar: recibirPedido,
  },
  cancelar: {
    titulo: "¿Cancelar este pedido?",
    detalle: "El stock no cambia. Un pedido cancelado no se puede reabrir:",
    boton: "Sí, cancelar el pedido",
    color: "red",
    listo: "Pedido cancelado",
    ejecutar: cancelarPedido,
  },
};

// Confirma antes de recibir o cancelar: ninguna de las dos se deshace.
export default function ModalCerrarPedido({
  pedido,
  accion,
  onClose,
  onTerminado,
}) {
  const toast = useToast();
  const [guardando, setGuardando] = useState(false);

  const { titulo, detalle, boton, color, listo, ejecutar } = ACCIONES[accion];

  const confirmar = async () => {
    if (guardando) return;

    try {
      setGuardando(true);
      await ejecutar(pedido);
      toast({ title: listo, status: "success" });
    } catch (error) {
      toast({
        title:
          error.response?.data?.mensaje ||
          "No se pudo actualizar el pedido",
        status: "error",
        duration: 8000,
        isClosable: true,
      });
    }

    // También si falló: la lista pudo haber quedado vieja.
    onTerminado();
  };

  return (
    <Modal isOpen onClose={() => !guardando && onClose()} isCentered>
      <ModalOverlay />

      <ModalContent>
        <ModalHeader>{titulo}</ModalHeader>

        <ModalBody>
          <Text mb={3}>{detalle}</Text>

          <UnorderedList spacing={1}>
            {pedido.items.map((item, indice) => (
              <ListItem key={indice}>
                {describirPapel(item.productoId)}:{" "}
                <strong>{formatearHojas(item.cantidad)}</strong>
              </ListItem>
            ))}
          </UnorderedList>
        </ModalBody>

        <ModalFooter>
          <Button mr={3} onClick={onClose} isDisabled={guardando}>
            Volver
          </Button>

          <Button
            colorScheme={color}
            onClick={confirmar}
            isLoading={guardando}
          >
            {boton}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
