import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  Text,
  Wrap,
} from "@chakra-ui/react";

import { FiCheck } from "react-icons/fi";

import { formatearMomento } from "../../../shared/utils/fechas";
import { describirPapel, formatearHojas } from "../utils/papel";

const ESTADOS = {
  PENDIENTE: { texto: "Pendiente", color: "yellow" },
  RECIBIDO: { texto: "Recibido", color: "green" },
  CANCELADO: { texto: "Cancelado", color: "gray" },
};

const firmar = (accion, momento, usuario) =>
  `${accion} el ${formatearMomento(momento)}${
    usuario?.nombre ? ` por ${usuario.nombre}` : ""
  }`;

export default function TarjetaPedido({
  pedido,
  puedeGestionar,
  onRecibir,
  onEditar,
  onCancelar,
}) {
  const { texto, color } = ESTADOS[pedido.estado];

  return (
    <Box bg="white" borderRadius="xl" shadow="sm" p={5}>
      <Flex justify="space-between" align="start" gap={4} mb={3}>
        <Box minW={0}>
          <Heading size="sm" overflowWrap="anywhere">
            {pedido.proveedor || "Sin proveedor"}
          </Heading>

          <Text fontSize="sm" color="gray.500">
            {firmar("Pedido", pedido.createdAt, pedido.creadoPor)}
          </Text>

          {pedido.cerradoEn && (
            <Text fontSize="sm" color="gray.500">
              {firmar(texto, pedido.cerradoEn, pedido.cerradoPor)}
            </Text>
          )}
        </Box>

        <Badge colorScheme={color}>{texto}</Badge>
      </Flex>

      {pedido.items.map((item, indice) => (
        <Flex
          key={indice}
          justify="space-between"
          gap={4}
          py={2}
          borderTop="1px solid"
          borderColor="gray.100"
        >
          <Text>{describirPapel(item.productoId)}</Text>
          <Text fontWeight="600" whiteSpace="nowrap">
            {formatearHojas(item.cantidad)}
          </Text>
        </Flex>
      ))}

      {pedido.observacion && (
        <Text mt={3} fontSize="sm" overflowWrap="anywhere">
          {pedido.observacion}
        </Text>
      )}

      {puedeGestionar && pedido.estado === "PENDIENTE" && (
        <Wrap mt={4} spacing={2}>
          <Button
            size="sm"
            colorScheme="green"
            leftIcon={<FiCheck />}
            onClick={onRecibir}
          >
            Marcar como recibido
          </Button>

          <Button size="sm" onClick={onEditar}>
            Editar
          </Button>

          <Button
            size="sm"
            variant="ghost"
            colorScheme="red"
            onClick={onCancelar}
          >
            Cancelar pedido
          </Button>
        </Wrap>
      )}
    </Box>
  );
}
