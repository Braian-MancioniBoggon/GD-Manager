import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  IconButton,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Select,
  SimpleGrid,
  Text,
  VStack,
  useToast,
} from "@chakra-ui/react";

import { useEffect, useState } from "react";
import { FiTrash2 } from "react-icons/fi";

import { obtenerProductos } from "../../stock/services/productoService";
import { titulo } from "../../../shared/utils/formatoTexto";
import { crearPedido, editarPedido } from "../services/pedidoService";
import { describirPapel } from "../utils/papel";

const PAPEL_VACIO = { tipo: "", gramaje: "", productoId: "", cantidad: "" };

const esCantidadValida = (cantidad) =>
  Number.isSafeInteger(Number(cantidad)) && Number(cantidad) > 0;

// Se monta en cada apertura: arranca con los datos del pedido
// a editar, o vacío si es uno nuevo.
export default function ModalPedido({ pedido, onClose, onGuardado }) {
  const toast = useToast();

  const [productos, setProductos] = useState([]);
  const [papel, setPapel] = useState(PAPEL_VACIO);

  const [items, setItems] = useState(() =>
    (pedido?.items || [])
      .filter(({ productoId }) => productoId)
      .map(({ productoId, cantidad }) => ({
        productoId: productoId._id,
        descripcion: describirPapel(productoId),
        cantidad: String(cantidad),
      }))
  );

  const [proveedor, setProveedor] = useState(pedido?.proveedor || "");
  const [observacion, setObservacion] = useState(pedido?.observacion || "");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    obtenerProductos()
      .then((data) => setProductos(data.filter((p) => p.activo)))
      .catch((error) =>
        toast({
          title:
            error.response?.data?.mensaje ||
            "No se pudieron cargar los papeles",
          status: "error",
        })
      );
  }, [toast]);

  const tipos = [...new Set(productos.map((p) => p.tipo))];

  const gramajes = [
    ...new Set(
      productos
        .filter((p) => p.tipo === papel.tipo)
        .map((p) => p.gramaje)
    ),
  ];

  const medidas = productos.filter(
    (p) =>
      p.tipo === papel.tipo &&
      p.gramaje === Number(papel.gramaje)
  );

  const agregar = () => {
    const producto = medidas.find((p) => p._id === papel.productoId);

    if (!esCantidadValida(papel.cantidad)) {
      toast({
        title: "Cantidad no válida",
        description:
          "Ingresá un número entero mayor a cero, sin puntos ni comas.",
        status: "warning",
      });
      return;
    }

    if (items.some((item) => item.productoId === producto._id)) {
      toast({
        title: "Ese papel ya está en el pedido",
        description: "Cambiá la cantidad en la lista.",
        status: "warning",
      });
      return;
    }

    setItems([
      ...items,
      {
        productoId: producto._id,
        descripcion: describirPapel(producto),
        cantidad: papel.cantidad,
      },
    ]);

    setPapel(PAPEL_VACIO);
  };

  const cambiarCantidad = (productoId, cantidad) =>
    setItems(
      items.map((item) =>
        item.productoId === productoId ? { ...item, cantidad } : item
      )
    );

  const quitar = (productoId) =>
    setItems(items.filter((item) => item.productoId !== productoId));

  // No se puede cerrar mientras se está guardando.
  const cerrar = () => {
    if (!guardando) {
      onClose();
    }
  };

  const guardar = async () => {
    if (guardando) return;

    const datos = {
      items: items.map(({ productoId, cantidad }) => ({
        productoId,
        cantidad: Number(cantidad),
      })),
      proveedor,
      observacion,
    };

    try {
      setGuardando(true);

      await (pedido
        ? editarPedido(pedido, datos)
        : crearPedido(datos));

      toast({
        title: pedido ? "Pedido actualizado" : "Pedido guardado",
        status: "success",
      });

      onGuardado();
    } catch (error) {
      toast({
        title:
          error.response?.data?.mensaje ||
          "No se pudo guardar el pedido",
        status: "error",
        duration: 8000,
        isClosable: true,
      });

      setGuardando(false);
    }
  };

  // Lo elegido y sin agregar se perdería al guardar.
  const papelSinAgregar = Boolean(papel.productoId);

  return (
    <Modal isOpen onClose={cerrar} size="xl">
      <ModalOverlay />

      <ModalContent>
        <ModalHeader>
          {pedido ? "Editar pedido" : "Nuevo pedido de papel"}
        </ModalHeader>

        <ModalCloseButton />

        <ModalBody>
          <VStack spacing={4} align="stretch">
            <FormControl>
              <FormLabel>Proveedor</FormLabel>

              <Input
                value={proveedor}
                maxLength={300}
                placeholder="Opcional"
                onChange={(e) => setProveedor(e.target.value)}
              />
            </FormControl>

            <Box borderWidth="1px" borderRadius="md" p={4}>
              <SimpleGrid columns={2} spacing={3}>
                <FormControl>
                  <FormLabel>Tipo</FormLabel>

                  <Select
                    value={papel.tipo}
                    onChange={(e) =>
                      setPapel({
                        ...PAPEL_VACIO,
                        tipo: e.target.value,
                        cantidad: papel.cantidad,
                      })
                    }
                  >
                    <option value="" disabled>
                      Elegir tipo
                    </option>

                    {tipos.map((tipo) => (
                      <option key={tipo} value={tipo}>
                        {titulo(tipo)}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Gramaje</FormLabel>

                  <Select
                    value={papel.gramaje}
                    isDisabled={!papel.tipo}
                    onChange={(e) =>
                      setPapel({
                        ...papel,
                        gramaje: e.target.value,
                        productoId: "",
                      })
                    }
                  >
                    <option value="" disabled>
                      Elegir gramaje
                    </option>

                    {gramajes.map((gramaje) => (
                      <option key={gramaje} value={gramaje}>
                        {gramaje}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Medida</FormLabel>

                  <Select
                    value={papel.productoId}
                    isDisabled={!papel.gramaje}
                    onChange={(e) =>
                      setPapel({ ...papel, productoId: e.target.value })
                    }
                  >
                    <option value="" disabled>
                      Elegir medida
                    </option>

                    {medidas.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.anchoCm} x {p.altoCm}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>Hojas</FormLabel>

                  <Input
                    type="number"
                    min={1}
                    value={papel.cantidad}
                    onChange={(e) =>
                      setPapel({ ...papel, cantidad: e.target.value })
                    }
                  />
                </FormControl>
              </SimpleGrid>

              <Button
                mt={4}
                w="100%"
                onClick={agregar}
                isDisabled={!papel.productoId || !papel.cantidad}
              >
                Agregar al pedido
              </Button>
            </Box>

            {items.map((item) => (
              <Flex key={item.productoId} align="center" gap={3}>
                <Text flex={1}>{item.descripcion}</Text>

                <Input
                  type="number"
                  min={1}
                  w="120px"
                  aria-label={`Hojas de ${item.descripcion}`}
                  value={item.cantidad}
                  isInvalid={!esCantidadValida(item.cantidad)}
                  onChange={(e) =>
                    cambiarCantidad(item.productoId, e.target.value)
                  }
                />

                <IconButton
                  aria-label={`Quitar ${item.descripcion}`}
                  icon={<FiTrash2 />}
                  variant="ghost"
                  colorScheme="red"
                  onClick={() => quitar(item.productoId)}
                />
              </Flex>
            ))}

            <FormControl>
              <FormLabel>Comentario</FormLabel>

              <Input
                value={observacion}
                maxLength={300}
                placeholder="Opcional"
                onChange={(e) => setObservacion(e.target.value)}
              />
            </FormControl>
          </VStack>
        </ModalBody>

        <ModalFooter>
          <Button mr={3} onClick={cerrar} isDisabled={guardando}>
            Cancelar
          </Button>

          <Button
            colorScheme="red"
            onClick={guardar}
            isLoading={guardando}
            isDisabled={
              papelSinAgregar ||
              items.length === 0 ||
              !items.every((item) => esCantidadValida(item.cantidad))
            }
          >
            {pedido ? "Guardar cambios" : "Guardar pedido"}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
