// CHEQUE = cheque físico (con cuenta B o V); ECHEQ = cheque electrónico.

export function describirTipoCheque(cheque) {
  if (!cheque) {
    return "-";
  }

  if (cheque.tipo === "ECHEQ") {
    return "E-cheq";
  }

  return cheque.cuenta
    ? `Físico · Cuenta ${cheque.cuenta}`
    : "Físico · Sin cuenta";
}

// Un E-cheq no lleva cuenta; un cheque físico exige B o V.
export function faltaCuenta(tipo, cuenta) {
  return tipo === "CHEQUE" && !["B", "V"].includes(cuenta);
}
