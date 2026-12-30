// Convierte un número escrito con formato argentino.
//
//   "1.500"     -> 1500
//   "1.234,56"  -> 1234.56
//   "1500,5"    -> 1500.5
//   "1500.50"   -> 1500.5
//
// Devuelve NaN si el texto no es válido o es ambiguo.

export function parsearNumero(texto) {
  const valor = String(texto ?? "").trim();

  // Con separador de miles: 1.500 o 1.234.567,89
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d{1,2})?$/.test(valor)) {
    return Number(valor.replace(/\./g, "").replace(",", "."));
  }

  // Sin separador de miles: 1500, 1500,5 o 1500.50
  if (/^\d+([.,]\d{1,2})?$/.test(valor)) {
    return Number(valor.replace(",", "."));
  }

  return NaN;
}

// Texto para cargar un número guardado en un campo editable.
export function numeroParaEditar(numero) {
  if (numero === null || numero === undefined || numero === "") {
    return "";
  }

  // Dos decimales como máximo, igual que lo que acepta el campo.
  return String(Math.round(Number(numero) * 100) / 100)
    .replace(".", ",");
}
