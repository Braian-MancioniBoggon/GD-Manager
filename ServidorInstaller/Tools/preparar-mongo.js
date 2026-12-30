const path = require("path");
const { createRequire } = require("module");

const { BACKEND, HOST_MONGO, PUERTO_MONGO, REPLICA } = require("./configuracion");
const { leerCredenciales, uriMongo } = require("./seguridad");

const NO_AUTORIZADO = 13;
const YA_INICIADO = 23;
const ESPERA_PRIMARIO = 60000;

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function conectar(uri, tarea) {
  const { mongo } = createRequire(path.join(BACKEND, "server.js"))("mongoose");
  const cliente = new mongo.MongoClient(uri, { serverSelectionTimeoutMS: 10000 });

  try {
    await cliente.connect();
    return await tarea(cliente.db("admin"));
  } finally {
    await cliente.close().catch(() => {});
  }
}

async function esperarPrimario(admin) {
  const limite = Date.now() + ESPERA_PRIMARIO;

  while (!(await admin.command({ hello: 1 })).isWritablePrimary) {
    if (Date.now() > limite) {
      throw new Error("MongoDB no quedó disponible para escribir.");
    }

    await esperar(200);
  }
}

// La primera vez no hay usuarios, y MongoDB solo permite crear el primero
// desde la misma PC. Sirve igual para una base que ya tenía datos.
async function primeraVez(administracion) {
  await conectar(
    `mongodb://${HOST_MONGO}:${PUERTO_MONGO}/?directConnection=true`,
    async (admin) => {
      try {
        await admin.command({
          replSetInitiate: {
            _id: REPLICA,
            members: [{ _id: 0, host: `${HOST_MONGO}:${PUERTO_MONGO}` }],
          },
        });
      } catch (error) {
        if (error.code !== YA_INICIADO && error.code !== NO_AUTORIZADO) {
          throw error;
        }
      }

      await esperarPrimario(admin);

      try {
        await admin.command({
          createUser: administracion.usuario,
          pwd: administracion.password,
          roles: ["root"],
        });
      } catch (error) {
        if (error.code === NO_AUTORIZADO) {
          throw new Error(
            "La base de datos tiene otra contraseña. Restaurá la carpeta " +
              '"seguridad" que corresponde a estos datos.'
          );
        }

        throw error;
      }
    }
  );
}

async function prepararMongo() {
  const { administracion, aplicacion } = leerCredenciales();
  const uri = uriMongo(administracion);

  const puedeEntrar = await conectar(uri, (admin) =>
    admin.command({ replSetGetStatus: 1 })
  ).then(
    () => true,
    () => false
  );

  if (!puedeEntrar) {
    await primeraVez(administracion);
  }

  await conectar(uri, async (admin) => {
    await esperarPrimario(admin);

    // El sistema trabaja con un usuario que solo accede a su base.
    const { users } = await admin.command({ usersInfo: aplicacion.usuario });

    await admin.command({
      [users.length ? "updateUser" : "createUser"]: aplicacion.usuario,
      pwd: aplicacion.password,
      roles: [{ role: "readWrite", db: "stock-papel" }],
    });
  });
}

if (require.main === module) {
  prepararMongo().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { prepararMongo };
