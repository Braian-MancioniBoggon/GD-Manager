import {
  Box,
  Button,
  FormControl,
  FormHelperText,
  FormLabel,
  Heading,
  Switch,
  Text,
  useToast,
} from "@chakra-ui/react";

import { useEffect, useState } from "react";
import { FiRepeat } from "react-icons/fi";

export default function ServidorPage() {
  const [ajustes, setAjustes] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const toast = useToast();

  useEffect(() => {
    window.stockPapel
      .obtenerAjustesServidor()
      .then(setAjustes);
  }, []);

  async function cambiarAutoconectar(evento) {
    const autoconectar = evento.target.checked;

    setGuardando(true);

    const guardado = await window.stockPapel
      .guardarAutoconectar(autoconectar)
      .catch(() => false);

    setGuardando(false);

    if (guardado) {
      setAjustes((actuales) => ({ ...actuales, autoconectar }));
      return;
    }

    toast({
      title: "No se pudo guardar el cambio",
      status: "error",
      duration: 3000,
    });
  }

  return (
    <Box p={6}>
      <Heading size="md" mb={1}>
        Servidor
      </Heading>

      <Text color="gray.500" fontSize="sm" mb={5}>
        Estos ajustes valen solo para esta PC.
      </Text>

      {ajustes && (
        <Box bg="white" borderRadius="xl" shadow="sm" p={6} maxW="560px">
          <Text color="gray.500" fontSize="sm">
            Conectado a
          </Text>

          <Text fontSize="lg" fontWeight="600" overflowWrap="anywhere">
            {ajustes.nombre}
          </Text>

          <Text color="gray.500" fontSize="sm" mb={4}>
            {ajustes.ip}
          </Text>

          <Button
            leftIcon={<FiRepeat />}
            onClick={() => window.stockPapel.cambiarServidor()}
          >
            Cambiar de servidor
          </Button>

          <FormControl mt={6}>
            <Box display="flex" alignItems="center" gap={3}>
              <Switch
                id="autoconectar"
                colorScheme="red"
                isChecked={ajustes.autoconectar}
                isDisabled={guardando}
                onChange={cambiarAutoconectar}
              />

              <FormLabel htmlFor="autoconectar" m={0}>
                Conectar automáticamente al último servidor usado
              </FormLabel>
            </Box>

            <FormHelperText>
              Si está desactivado y hay más de un servidor, al abrir el
              programa pregunta a cuál conectarse.
            </FormHelperText>
          </FormControl>
        </Box>
      )}
    </Box>
  );
}
