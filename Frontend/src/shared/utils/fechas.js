// Hay dos clases de fecha y se muestran distinto:
//
// - Fechas sin hora (vencimiento, emisión, contable): se guardan como
//   medianoche UTC. Convertirlas a hora local resta un día en Argentina.
//
// - Momentos (apertura, depósito, entrega): tienen hora real y
//   corresponden al día local.

function invertir(dia) {
  const [anio, mes, numero] = dia.split("-");
  return `${numero}/${mes}/${anio}`;
}

// "AAAA-MM-DD" del día local de un momento.
export function obtenerDiaLocal(momento) {
  const fecha = new Date(momento);

  if (!momento || Number.isNaN(fecha.getTime())) {
    return "";
  }

  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");

  return `${anio}-${mes}-${dia}`;
}

export function formatearFechaSinHora(fecha) {
  const texto = String(fecha || "").slice(0, 10);

  return /^\d{4}-\d{2}-\d{2}$/.test(texto)
    ? invertir(texto)
    : "-";
}

export function formatearMomento(momento) {
  const dia = obtenerDiaLocal(momento);
  return dia ? invertir(dia) : "-";
}

// Las cajas anteriores al campo "dia" solo tienen el momento de apertura.
export function obtenerDiaCaja(caja) {
  return caja?.dia || obtenerDiaLocal(caja?.fecha);
}
