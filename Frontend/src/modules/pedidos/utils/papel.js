import { titulo } from "../../../shared/utils/formatoTexto";

export const describirPapel = (papel) =>
  papel
    ? `${titulo(papel.tipo)} ${papel.gramaje}g - ${papel.anchoCm} x ${papel.altoCm}`
    : "Papel eliminado";

export const formatearHojas = (cantidad) =>
  `${cantidad.toLocaleString("es-AR")} ${cantidad === 1 ? "hoja" : "hojas"}`;
