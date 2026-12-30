// Crea el primer administrador de una instalación nueva.
// Se ejecuta en la PC del servidor: no hay ninguna ruta de la API
// que permita hacerlo desde la red.
//
// Recibe {"nombre": "...", "password": "..."} por la entrada estándar,
// para que la contraseña no quede a la vista en la línea de comandos.

require("dotenv").config();

const bcrypt = require("bcrypt");
const mongoose = require("mongoose");

const Usuario = require("../models/Usuario");
const { errorDePassword } = require("../utils/contrasenas");

const { Rol, permisosDisponibles } = Usuario;

async function crearAdministrador({ nombre, password } = {}) {
  if (typeof nombre !== "string" || !nombre.trim()) {
    throw new Error("Ingresá un nombre");
  }

  const error = errorDePassword(password);

  if (error) {
    throw new Error(error);
  }

  if (await Usuario.exists({})) {
    throw new Error(
      "Ya hay usuarios creados. Un administrador puede agregar más desde Configuración."
    );
  }

  const rol = await Rol.findOneAndUpdate(
    { nombre: "Administrador" },
    { $set: { permisos: permisosDisponibles, activo: true } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );

  return Usuario.create({
    nombre: nombre.trim(),
    password: await bcrypt.hash(password, 10),
    rol: rol._id,
  });
}

async function leerEntrada() {
  let texto = "";

  for await (const parte of process.stdin.setEncoding("utf8")) {
    texto += parte;
  }

  return JSON.parse(texto);
}

async function ejecutar() {
  try {
    const datos = await leerEntrada();

    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
    });

    const usuario = await crearAdministrador(datos);

    console.log(JSON.stringify({ ok: true, nombre: usuario.nombre }));
  } catch (error) {
    console.log(JSON.stringify({ ok: false, mensaje: error.message }));
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  ejecutar();
}

module.exports = { crearAdministrador };
