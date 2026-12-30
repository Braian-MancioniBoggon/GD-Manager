const path = require("path");
const { createRequire } = require("module");
const { BACKEND, HOST_MONGO, PUERTO_MONGO } = require("./configuracion");

// Pide a MongoDB que guarde todo y se cierre.
// En Windows, matar el proceso equivale a un corte de luz.
async function apagarMongo() {
  const { mongo } = createRequire(path.join(BACKEND, "server.js"))("mongoose");

  const cliente = new mongo.MongoClient(
    `mongodb://${HOST_MONGO}:${PUERTO_MONGO}/?directConnection=true`,
    { serverSelectionTimeoutMS: 5000 }
  );

  try {
    await cliente.connect();

    // MongoDB corta la conexión al cerrarse: ese error es el esperado.
    await cliente
      .db("admin")
      .command({ shutdown: 1 })
      .catch((error) => {
        if (error instanceof mongo.MongoServerError) {
          throw error;
        }
      });
  } finally {
    await cliente.close().catch(() => {});
  }
}

if (require.main === module) {
  apagarMongo().catch((error) => {
    console.error("No se pudo cerrar MongoDB:", error.message);
    process.exitCode = 1;
  });
}

module.exports = { apagarMongo };
