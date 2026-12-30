const mongoose = require("mongoose");

// Cada inicio de sesión genera un token al azar. Acá se guarda solo
// su hash: quien lea la base no puede usarlo para entrar.
const sesionSchema = new mongoose.Schema(
  {
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },

    usuario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Usuario",
      required: true,
      index: true,
    },

    expiraEn: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// MongoDB borra las sesiones vencidas.
sesionSchema.index(
  { expiraEn: 1 },
  { expireAfterSeconds: 0 }
);

module.exports = mongoose.model("Sesion", sesionSchema);
