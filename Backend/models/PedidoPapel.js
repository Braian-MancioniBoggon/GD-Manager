const mongoose = require("mongoose");

const usuario = {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Usuario",
};

const pedidoPapelSchema = new mongoose.Schema(
  {
    items: [
      {
        _id: false,

        productoId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Producto",
          required: true,
        },

        cantidad: {
          type: Number,
          required: true,
          min: 1,
        },
      },
    ],

    proveedor: {
      type: String,
      default: "",
    },

    observacion: {
      type: String,
      default: "",
    },

    // Al pasar a RECIBIDO, las hojas se suman al stock.
    // RECIBIDO y CANCELADO son definitivos.
    estado: {
      type: String,
      enum: ["PENDIENTE", "RECIBIDO", "CANCELADO"],
      default: "PENDIENTE",
    },

    creadoPor: { ...usuario, required: true },

    // Quién lo recibió o canceló, y cuándo.
    cerradoPor: usuario,

    cerradoEn: Date,

    // Aumenta con cada cambio: evita recibir un pedido
    // que otro usuario modificó mientras tanto.
    revision: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

pedidoPapelSchema.index({
  estado: 1,
  createdAt: -1,
});

module.exports = mongoose.model(
  "PedidoPapel",
  pedidoPapelSchema
);
