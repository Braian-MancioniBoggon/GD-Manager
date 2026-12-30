import {
  FormControl,
  FormLabel,
  Select,
} from "@chakra-ui/react";

export default function CamposTipoCheque({
  tipo,
  cuenta,
  onCambiarTipo,
  onCambiarCuenta,
}) {

  return (
    <>

      <FormControl isRequired>

        <FormLabel fontSize="sm">
          Tipo
        </FormLabel>

        <Select
          value={tipo}
          onChange={(e) =>
            onCambiarTipo(e.target.value)
          }
        >
          <option value="CHEQUE">
            Cheque físico
          </option>

          <option value="ECHEQ">
            E-cheq
          </option>
        </Select>

      </FormControl>

      <FormControl
        isRequired={tipo === "CHEQUE"}
        isDisabled={tipo === "ECHEQ"}
      >

        <FormLabel fontSize="sm">
          Cuenta
        </FormLabel>

        <Select
          value={tipo === "ECHEQ" ? "" : cuenta}
          onChange={(e) =>
            onCambiarCuenta(e.target.value)
          }
          placeholder={
            tipo === "ECHEQ"
              ? "No corresponde"
              : "Seleccioná una cuenta"
          }
        >
          <option value="B">
            B
          </option>

          <option value="V">
            V
          </option>
        </Select>

      </FormControl>

    </>
  );
}
