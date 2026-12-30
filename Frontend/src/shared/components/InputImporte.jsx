import {
  Input,
  Text,
} from "@chakra-ui/react";

import { parsearNumero } from "../utils/importes";

// Campo de importe con formato argentino. Muestra cómo se
// interpreta lo escrito para evitar errores con puntos y comas.
export default function InputImporte({
  value,
  onChange,
  ...props
}) {

  const importe =
    parsearNumero(value);

  const vacio =
    String(value ?? "").trim() === "";

  const valido =
    !Number.isNaN(importe);

  return (
    <>

      <Input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder="Ej. 1.500,50"
        value={value}
        onChange={(e) =>
          onChange(e.target.value)
        }
        {...props}
      />

      {!vacio && (

        <Text
          mt={1}
          fontSize="xs"
          color={
            valido
              ? "gray.500"
              : "red.500"
          }
        >
          {valido
            ? importe.toLocaleString(
                "es-AR",
                {
                  style: "currency",
                  currency: "ARS",
                }
              )
            : "Importe no válido. Ejemplo: 1.500,50"}
        </Text>

      )}

    </>
  );
}
