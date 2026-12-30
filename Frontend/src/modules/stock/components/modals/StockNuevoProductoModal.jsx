import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Button,
  FormControl,
  FormLabel,
  Input,
  VStack,
  useToast,
  Select,
} from "@chakra-ui/react";

import { useEffect, useState } from "react";
import { crearProducto } from "../../services/productoService";
import { useStock } from "../../context/StockContext";
import { parsearNumero } from "../../../../shared/utils/importes";

export default function StockNuevoProductoModal({
  isOpen,
  onClose,
  onProductoCreado,
}) {
  const toast = useToast();
  const { refrescarStock } = useStock();

  const [tipo, setTipo] = useState("");
  const [prioridad, setPrioridad] = useState("2");
  const [gramaje, setGramaje] = useState("");
  const [anchoCm, setAnchoCm] = useState("");
  const [altoCm, setAltoCm] = useState("");
  const [stockMinimo, setStockMinimo] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      limpiarFormulario();
    }
  }, [isOpen]);

  const limpiarFormulario = () => {
    setTipo("");
    setPrioridad(2);
    setGramaje("");
    setAnchoCm("");
    setAltoCm("");
    setStockMinimo("");
  };

  // No se puede cerrar mientras se está guardando.
  const cerrar = () => {
    if (!guardando) {
      onClose();
    }
  };

  const guardarProducto = async () => {
    if (guardando) return;

    const datos = {
      tipo,
      prioridad,
      gramaje: parsearNumero(gramaje),
      anchoCm: parsearNumero(anchoCm),
      altoCm: parsearNumero(altoCm),
      stockMinimo:
        stockMinimo === ""
          ? 0
          : parsearNumero(stockMinimo),
    };

    if (
      !tipo.trim() ||
      !(datos.gramaje > 0) ||
      !(datos.anchoCm > 0) ||
      !(datos.altoCm > 0) ||
      !Number.isInteger(datos.stockMinimo)
    ) {
      toast({
        title: "Revisá los datos del papel",
        description:
          "Completá tipo, gramaje, ancho y alto. El stock mínimo debe ser un número entero.",
        status: "warning",
      });

      return;
    }

    try {
      setGuardando(true);

      await crearProducto(datos);

      toast({
        title: "Producto creado",
        status: "success",
        duration: 2500,
      });

      refrescarStock();
      onClose();
    } catch (error) {
      toast({
        title:
          error.response?.data?.mensaje ||
          "Error",
        status: "error",
      });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={cerrar}
    >
      <ModalOverlay />

      <ModalContent>
        <ModalHeader>
          Nuevo Papel
        </ModalHeader>

        <ModalCloseButton />

        <ModalBody>
          <VStack spacing={4}>
            <FormControl>
              <FormLabel>
                Tipo
              </FormLabel>

              <Input
                value={tipo}
                onChange={(e) =>
                  setTipo(
                    e.target.value
                  )
                }
              />
            </FormControl>

            <FormControl>
                <FormLabel>
                    Prioridad
                </FormLabel>

                <Select
                    value={prioridad}
                    onChange={(e)=>
                        setPrioridad(
                            Number(e.target.value)
                        )
                    }
                >
                    <option value={1}>
                        A - Muy importante
                    </option>
                    <option value={2}>
                        B - Normal
                    </option>
                    <option value={3}>
                        C - Baja
                    </option>
                </Select>
                  
            </FormControl>

            <FormControl>
              <FormLabel>
                Gramaje
              </FormLabel>

              <Input
                inputMode="decimal"
                value={gramaje}
                onChange={(e) =>
                  setGramaje(
                    e.target.value
                  )
                }
              />
            </FormControl>

            <FormControl>
              <FormLabel>
                Ancho (cm)
              </FormLabel>

              <Input
                inputMode="decimal"
                value={anchoCm}
                onChange={(e) =>
                  setAnchoCm(
                    e.target.value
                  )
                }
              />
            </FormControl>

            <FormControl>
              <FormLabel>
                Alto (cm)
              </FormLabel>

              <Input
                inputMode="decimal"
                value={altoCm}
                onChange={(e) =>
                  setAltoCm(
                    e.target.value
                  )
                }
              />
            </FormControl>

            <FormControl>
              <FormLabel>
                Stock mínimo
              </FormLabel>

              <Input
                inputMode="decimal"
                value={stockMinimo}
                onChange={(e) =>
                  setStockMinimo(
                    e.target.value
                  )
                }
              />
            </FormControl>
          </VStack>
        </ModalBody>

        <ModalFooter>
          <Button
            mr={3}
            onClick={cerrar}
            isDisabled={guardando}
          >
            Cancelar
          </Button>

          <Button
            colorScheme="blue"
            onClick={
              guardarProducto
            }
            isLoading={guardando}
          >
            Guardar
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}