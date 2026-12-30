const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
require("dotenv").config();

const productoRoutes = require("./routes/productoRoutes");
const movimientoRoutes = require("./routes/movimientoRoutes");
const stockRoutes = require("./routes/stockRoutes");
const usuarioRoutes = require("./routes/usuarioRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const { iniciarDiscovery, detenerDiscovery, } = require("./discovery/serverDiscovery");
const cajaRoutes = require("./routes/cajaRoutes");
const chequeRoutes = require("./routes/chequeRoutes");
const { esOrigenPermitido } = require("./utils/origenes");

const PORT =
  Number(process.env.PORT) || 5000;

const app = express();

app.use(
  cors({
    origin: (origen, responder) =>
      responder(null, esOrigenPermitido(origen, PORT)),
  })
);
app.use(express.json());


// ========================================
// MONGODB
// ========================================

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB conectado");
  })
  .catch((err) => {
    console.log("Error MongoDB:", err);
  });


// ========================================
// API
// ========================================

app.get("/api", (req, res) => {
  res.json({
    ok: true,
    mensaje: "API Stock Papel funcionando",
  });
});

app.use("/api/productos", productoRoutes);
app.use("/api/movimientos", movimientoRoutes);
app.use("/api/stock", stockRoutes);
app.use("/api/usuarios", usuarioRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/caja", cajaRoutes);
app.use("/api/cheques", chequeRoutes);


// ========================================
// FRONTEND REACT
// ========================================

// En el servidor instalado, la interfaz está junto al backend.
// En el repositorio, Vite la compila dentro de ServidorInstaller.
const frontendPath =
  [
    path.join(__dirname, "../Frontend/dist"),
    path.join(__dirname, "../ServidorInstaller/Frontend/dist"),
  ].find((carpeta) =>
    fs.existsSync(path.join(carpeta, "index.html"))
  ) || path.join(__dirname, "../Frontend/dist");

app.use(express.static(frontendPath));


// ========================================
// REACT ROUTING
// ========================================

app.get(/.*/, (req, res) => {
  res.sendFile(
    path.join(frontendPath, "index.html")
  );
});


// ========================================
// SERVIDOR
// ========================================

const server = app.listen(
  PORT,
  "0.0.0.0",
  (error) => {

    // Express 5 también llama a esta función si no pudo abrir el puerto.
    if (error) {

      console.error(
        error.code === "EADDRINUSE"
          ? `El puerto ${PORT} ya está en uso por otro programa.`
          : `No se pudo abrir el puerto ${PORT}: ${error.message}`
      );

      process.exit(1);

    }

    console.log(
      `Servidor ejecutándose en puerto ${PORT}`
    );

    iniciarDiscovery();

  }
);


// ========================================
// CIERRE DEL SERVIDOR
// ========================================

let cerrando = false;

function cerrarServidor() {

  if (cerrando) {
    return;
  }

  cerrando = true;

  console.log(
    "\nCerrando servidor..."
  );

  detenerDiscovery();

  // Si una petición no termina, no se espera para siempre.
  setTimeout(() => process.exit(0), 8000).unref();

  server.close(async () => {

    await mongoose.disconnect().catch(() => {});

    console.log(
      "Servidor cerrado."
    );

    process.exit(0);

  });

}

process.on(
  "SIGINT",
  cerrarServidor
);

process.on(
  "SIGTERM",
  cerrarServidor
);

// En Windows, SIGTERM corta el proceso sin avisarle:
// Stock Papel Server pide el cierre con un mensaje.
process.on(
  "message",
  (mensaje) => {

    if (mensaje === "cerrar") {
      cerrarServidor();
    }

  }
);