import api from "../../../shared/services/api";

export const obtenerPedidos = async (estado) => {
  const { data } = await api.get("/pedidos", {
    params: { estado },
  });

  return data;
};

export const crearPedido = async (datos) => {
  const { data } = await api.post("/pedidos", datos);

  return data;
};

// "revision" es la que está en pantalla: el servidor rechaza
// el cambio si otro usuario modificó el pedido mientras tanto.

export const editarPedido = async ({ _id, revision }, datos) => {
  const { data } = await api.put(`/pedidos/${_id}`, {
    ...datos,
    revision,
  });

  return data;
};

export const cancelarPedido = async ({ _id, revision }) => {
  const { data } = await api.post(`/pedidos/${_id}/cancelar`, {
    revision,
  });

  return data;
};

export const recibirPedido = async ({ _id, revision }) => {
  const { data } = await api.post(`/pedidos/${_id}/recibir`, {
    revision,
  });

  return data;
};
