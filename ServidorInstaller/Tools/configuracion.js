const path = require("path");

const BASE = path.join(__dirname, "..");

const HOST_MONGO = "127.0.0.1";
const PUERTO_MONGO = Number(process.env.STOCK_PAPEL_PUERTO_MONGO) || 27017;
const PUERTO_API = Number(process.env.STOCK_PAPEL_PUERTO) || 5000;

// Los datos no se guardan en Program Files, sino en los datos
// compartidos de Windows: C:\ProgramData\Stock Papel Server
const DATOS = path.join(
  process.env.ProgramData || "C:\\ProgramData",
  "Stock Papel Server"
);

module.exports = {
  BASE,
  HOST_MONGO,
  PUERTO_MONGO,
  PUERTO_API,
  NODE: path.join(BASE, "Node", "node.exe"),
  MONGOD: path.join(BASE, "Mongodb", "bin", "mongod.exe"),
  BACKEND: path.join(BASE, "Backend"),
  DATOS_MONGO: path.join(DATOS, "data"),
  RESPALDOS: path.join(DATOS, "backups"),

  // El backend recibe su configuración al iniciar:
  // el instalador no incluye ningún archivo .env.
  ENTORNO_BACKEND: {
    PORT: String(PUERTO_API),
    MONGO_URI: `mongodb://${HOST_MONGO}:${PUERTO_MONGO}/stock-papel`,
  },
};
