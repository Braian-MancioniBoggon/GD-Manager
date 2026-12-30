import api from "../../../shared/services/api";


export async function actualizarProducto(
  id,
  datos
) {

  const response =
    await api.put(
      `/productos/${id}`,
      datos
    );

  return response.data;

}


export async function cambiarEstadoTipo(
  tipo,
  activo
) {

  const response =
    await api.put(
      `/productos/tipo/${encodeURIComponent(tipo)}/estado`,
      { activo }
    );

  return response.data;

}