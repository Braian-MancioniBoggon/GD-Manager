const LARGO_MINIMO_PASSWORD = 6;

// bcrypt ignora lo que pase de 72 bytes.
function errorDePassword(password) {
  if (
    typeof password !== "string" ||
    password.length < LARGO_MINIMO_PASSWORD ||
    Buffer.byteLength(password) > 72
  ) {
    return `La contraseña debe tener entre ${LARGO_MINIMO_PASSWORD} y 72 caracteres`;
  }

  return null;
}

module.exports = { errorDePassword };
